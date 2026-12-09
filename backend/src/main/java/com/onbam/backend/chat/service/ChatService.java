package com.onbam.backend.chat.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.core.JacksonException;
import com.onbam.backend.chat.dto.ChatTurnRequestDto;
import com.onbam.backend.chat.dto.ChatTurnResponseDto;
import com.onbam.backend.chat.dto.ChatActivityRequestDto;
import com.onbam.backend.chat.dto.ChatActivityResponseDto;
import com.onbam.backend.chat.dto.ChatHistoryMessageDto;
import com.onbam.backend.chat.dto.ChatHistoryResponseDto;
import com.onbam.backend.chat.entity.ChatMessageEntity;
import com.onbam.backend.chat.entity.ChatSessionEntity;
import com.onbam.backend.chat.repository.ChatMessageRepository;
import com.onbam.backend.chat.repository.ChatRepository;
import com.onbam.backend.emotion.entity.EmotionEntity;
import com.onbam.backend.emotion.repository.EmotionRepository;
import com.onbam.backend.sleep.entity.RestSessionEntity;
import com.onbam.backend.sleep.entity.SleepRecordEntity;
import com.onbam.backend.sleep.repository.RestSessionRepository;
import com.onbam.backend.user.repository.UserRepository;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
public class ChatService {
    private static final Set<String> CHARACTERS = Set.of("DANBAM", "TANBAM", "KKULBAM", "BYEOLBAM");
    private final ChatRepository chatRepository;
    private final ChatMessageRepository messageRepository;
    private final EmotionRepository emotionRepository;
    private final UserRepository userRepository;
    private final RestSessionRepository restSessionRepository; // [12/2 추가] 수면모드(휴식) 켜짐 확인용
    private final JsonMapper jsonMapper;
    private final EntityManager entityManager;

    @Value("${onbam.chat.idle-minutes:33}")
    private int idleMinutes;

    /** 본인 메시지만 최근 순서로 제한해 읽고, 화면에 쓰기 좋게 시간순으로 돌려줍니다. */
    @Transactional(readOnly = true)
    public ChatHistoryResponseDto getMessages(Long userId, Long beforeId, int limit) {
        if (limit < 1 || limit > 100 || (beforeId != null && beforeId < 1)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "조회 범위가 올바르지 않습니다.");
        }
        List<ChatMessageEntity> page = new ArrayList<>(
                messageRepository.findByUserIdAndMessageIdLessThanOrderByMessageIdDesc(
                        userId, beforeId == null ? Long.MAX_VALUE : beforeId,
                        PageRequest.of(0, limit + 1)));
        boolean hasMore = page.size() > limit;
        if (hasMore) page.remove(limit);
        Collections.reverse(page);

        Map<Long, String> characterByChat = new HashMap<>();
        if (!page.isEmpty()) {
            List<Long> chatIds = page.stream().map(ChatMessageEntity::getChatId).distinct().toList();
            for (ChatSessionEntity session : chatRepository.findAllById(chatIds)) {
                characterByChat.put(session.getChatId(), session.getCharacterType());
            }
        }
        List<ChatHistoryMessageDto> messages = page.stream()
                .map(message -> new ChatHistoryMessageDto(
                        message.getMessageId(), message.getChatId(), message.getSender(),
                        message.getContent(), message.getInputType(),
                        characterByChat.get(message.getChatId()), message.getCreatedAt(),
                        readSleepStabilityScore(message)))
                .toList();
        Long nextCursor = hasMore ? page.get(0).getMessageId() : null;
        return new ChatHistoryResponseDto(messages, nextCursor, hasMore);
    }

    private Integer readSleepStabilityScore(ChatMessageEntity message) {
        String analysis = message.getAnalysisJson();
        if (analysis == null || analysis.isBlank()) return null;
        try {
            JsonNode score = jsonMapper.readTree(analysis).path("sleep_stability_score");
            return score.isIntegralNumber() ? score.asInt() : null;
        } catch (JacksonException ignored) {
            return null;
        }
    }

    /** 발화 내용은 저장하지 않고, 열린 대화가 있다면 사용자 활동 시각만 갱신합니다. */
    @Transactional
    public ChatActivityResponseDto recordActivity(Long userId, ChatActivityRequestDto request) {
        if (!CHARACTERS.contains(request.characterType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "캐릭터가 올바르지 않습니다.");
        }
        userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime cutoff = now.minusMinutes(idleMinutes);
        ChatSessionEntity session = chatRepository.findByUserIdAndEndedAtIsNullOrderByStartedAtDescChatIdDesc(userId)
                .stream()
                .filter(candidate -> candidate.getLastUserAt() != null &&
                        !candidate.getLastUserAt().isBefore(cutoff))
                .findFirst().orElse(null);
        if (session == null) return new ChatActivityResponseDto(null, now);
        session.touchUser(now);
        return new ChatActivityResponseDto(session.getChatId(), now);
    }

    /** 챗봇 답변까지 완성된 턴만 메시지 테이블에 저장합니다. */
    @Transactional
    public ChatTurnResponseDto saveTurn(Long userId, ChatTurnRequestDto request) {
        if (!CHARACTERS.contains(request.characterType()) ||
                !("TEXT".equals(request.inputType()) || "VOICE".equals(request.inputType()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "캐릭터 또는 입력 방식이 올바르지 않습니다.");
        }
        JsonNode analysis = request.emotionAnalysis();
        if (!analysis.isObject() || !analysis.path("probabilities").isObject() ||
                !analysis.path("sleep_stability_score").isNumber()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "감정분석 결과가 올바르지 않습니다.");
        }
        userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));

        ChatSessionEntity session = null;
        if (request.chatId() != null) {
            ChatSessionEntity candidate = chatRepository.findById(request.chatId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "대화를 찾을 수 없습니다."));
            if (!candidate.getUserId().equals(userId)) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "다른 회원의 대화입니다.");
            }
            if (candidate.getEndedAt() == null) session = candidate;
        }
        if (session == null) {
            session = ChatSessionEntity.builder().userId(userId)
                    .characterType(request.characterType()).build();
            session.touchUser(request.userActivityAt());
            session = chatRepository.save(session);
        }
        // [12/2 추가] 대화별 마지막 밤토리 저장 (안 B) : 이번 메시지를 나눈 밤토리로 이 대화방의 밤토리를 맞춤
        //   (새 대화방이면 위에서 같은 값으로 이미 들어가 있어서 그대로, 이어 쓰는 대화방이면 바뀐 밤토리로 고쳐짐)
        session.updateCharacterType(request.characterType());

        ChatMessageEntity userMessage = messageRepository.save(ChatMessageEntity.builder()
                .userId(userId).chatId(session.getChatId()).sender("USER")
                .content(request.userMessage()).inputType(request.inputType()).build());
        userMessage.setAnalysisJson(analysis.toString());
        ChatMessageEntity assistantMessage = messageRepository.save(ChatMessageEntity.builder()
                .userId(userId).chatId(session.getChatId()).sender("AI")
                .content(request.assistantMessage()).inputType("TEXT").build());

        JsonNode probabilities = analysis.path("probabilities");
        String label = analysis.path("major_emotions").path(0).asText("중립/일상");
        double probability = Math.max(0, Math.min(1, probabilities.path(label).asDouble(0)));
        emotionRepository.save(EmotionEntity.builder()
                .userId(userId).messageId(userMessage.getMessageId()).emotionLabel(label)
                .score(BigDecimal.valueOf(probability).setScale(4, RoundingMode.HALF_UP))
                .allScores(probabilities.toString())
                .modelVersion("koelectra-v5").build());
        return new ChatTurnResponseDto(session.getChatId(), userMessage.getMessageId(), assistantMessage.getMessageId());
    }

    public List<ChatSessionEntity> expiredSessions() {
        return chatRepository.findByEndedAtIsNullAndLastUserAtLessThanEqual(
                LocalDateTime.now().minusMinutes(idleMinutes));
    }

    /** HTTP 요청 전에 DB에서 요약 입력을 읽습니다. AI 호출 동안 DB 트랜잭션을 잡지 않습니다. */
    @Transactional(readOnly = true)
    public SummarySnapshot snapshotIfIdle(Long chatId) {
        ChatSessionEntity session = chatRepository.findById(chatId).orElse(null);
        if (session == null || session.getEndedAt() != null) return null;
        LocalDateTime lastUserAt = session.getLastUserAt();
        if (lastUserAt == null || lastUserAt.isAfter(LocalDateTime.now().minusMinutes(idleMinutes))) return null;
        return buildSnapshot(session);
    }

    /**
     * [12/2 추가] 사용자 종료(USER_END)용 : 이 회원이 "지금 하고 있는" 대화방을 찾아 요약 입력을 읽습니다.
     *   - 지금 하고 있는 대화 = 끝나지 않았고, 마지막 발화가 33분 안인 대화 중 가장 최근 것
     *     (recordActivity 가 이어 쓸 대화를 고르는 기준과 같음)
     *   - 33분이 이미 지난 대화는 여기서 끝내지 않고 자동 종료(IDLE / REST_MODE)에 맡김
     *   - 없으면 null (이미 끝났거나 대화를 안 한 경우)
     */
    @Transactional(readOnly = true)
    public SummarySnapshot snapshotForUserEnd(Long userId) {
        LocalDateTime cutoff = LocalDateTime.now().minusMinutes(idleMinutes);
        ChatSessionEntity session = chatRepository.findByUserIdAndEndedAtIsNullOrderByStartedAtDescChatIdDesc(userId)
                .stream()
                .filter(candidate -> candidate.getLastUserAt() != null &&
                        !candidate.getLastUserAt().isBefore(cutoff))
                .findFirst().orElse(null);
        if (session == null) return null;
        return buildSnapshot(session);
    }

    // [12/2 정리] 대화방의 메시지와 감정분석 기록을 AI 요약 요청 모양으로 모음 (자동 종료·사용자 종료 공통, 원래 snapshotIfIdle 안에 있던 코드)
    private SummarySnapshot buildSnapshot(ChatSessionEntity session) {
        Long chatId = session.getChatId();
        List<ChatMessageEntity> stored = messageRepository.findByChatIdOrderByCreatedAtAscMessageIdAsc(chatId);
        Long lastMessageId = stored.isEmpty() ? null : stored.get(stored.size() - 1).getMessageId();
        List<Map<String, String>> messages = new ArrayList<>();
        List<Map<String, Object>> emotionLogs = new ArrayList<>();
        for (ChatMessageEntity message : stored) {
            messages.add(Map.of("role", "USER".equals(message.getSender()) ? "user" : "assistant",
                    "content", message.getContent()));
            if (message.getAnalysisJson() != null) {
                emotionLogs.add(jsonMapper.readValue(message.getAnalysisJson(), Map.class));
            }
        }
        return new SummarySnapshot(chatId, session.getLastUserAt(), lastMessageId, messages, emotionLogs);
    }

    /** AI 응답을 기다리는 동안 새 발화가 들어왔으면 종료하지 않습니다. */
    @Transactional
    public boolean finishIfStillIdle(SummarySnapshot snapshot, JsonNode result) {
        ChatSessionEntity session = lockIfUnchanged(snapshot);
        if (session == null) return false;
        LocalDateTime lastUserAt = session.getLastUserAt();
        if (lastUserAt.isAfter(LocalDateTime.now().minusMinutes(idleMinutes))) return false;

        SummaryResult summary = parseSummary(result);
        LocalDateTime endedAt = lastUserAt.plusMinutes(idleMinutes); // 대화 종료 시각 = 마지막 발화 + 33분
                session.finish(endedAt, endReasonWithSleep(session, endedAt),
                summary.summary(), summary.start(), summary.end(), summary.amount(), summary.status());
        return true;
    }

    /**
     * [12/2 추가] 사용자가 직접 대화를 끝냄 (대화창 닫기 / 새 채팅) → end_reason = USER_END
     *   - 종료 시각은 "지금" (자동 종료처럼 마지막 발화 + 33분이 아님)
     *   - AI 요약을 기다리는 사이에 새 말이 들어왔거나, 다른 곳에서 먼저 끝냈으면 끝내지 않고 false
     */
    @Transactional
    public boolean finishByUser(SummarySnapshot snapshot, JsonNode result) {
        ChatSessionEntity session = lockIfUnchanged(snapshot);
        if (session == null) return false;

        SummaryResult summary = parseSummary(result);
        session.finish(LocalDateTime.now(), "USER_END",
                summary.summary(), summary.start(), summary.end(), summary.amount(), summary.status());
        return true;
    }

    /**
     * [12/2 정리] 끝내기 직전 공통 확인 (원래 finishIfStillIdle 안에 있던 코드)
     *   회원 줄을 잠근 뒤 최신 값을 다시 읽고, 요약 요청 때(snapshot)와 달라진 게 없을 때만 대화방을 돌려줌
     *   - 이미 끝났으면 null (자동 종료와 사용자 종료가 동시에 일어나도 먼저 끝낸 쪽만 저장됨)
     *   - 마지막 발화 시각이나 마지막 메시지가 바뀌었으면 null (그사이 새 말이 들어옴 → 아직 대화 중)
     */
    private ChatSessionEntity lockIfUnchanged(SummarySnapshot snapshot) {
        ChatSessionEntity session = chatRepository.findById(snapshot.chatId()).orElse(null);
        if (session == null || session.getEndedAt() != null) return null;
        userRepository.findByIdForUpdate(session.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));
        // 다른 서버 인스턴스가 먼저 종료했을 수도 있으므로 잠금을 얻은 뒤 최신 값을 읽습니다.
        entityManager.refresh(session);
        if (session.getEndedAt() != null) return null;
        Long lastMessageId = messageRepository.findTopByChatIdOrderByCreatedAtDescMessageIdDesc(snapshot.chatId())
                .map(ChatMessageEntity::getMessageId).orElse(null);
        if (!Objects.equals(session.getLastUserAt(), snapshot.lastUserAt()) ||
                !Objects.equals(lastMessageId, snapshot.lastMessageId())) return null;
        return session;
    }

    // [12/2 정리] AI 요약 응답 검사 (원래 finishIfStillIdle 안에 있던 코드) : 값이 범위를 벗어나면 저장하지 않고 오류
    private SummaryResult parseSummary(JsonNode result) {
        int start = result.path("start_stability_score").asInt(-1);
        int end = result.path("end_stability_score").asInt(-1);
        int amount = result.path("recovery_amount").asInt(1000);
        String status = result.path("recovery_status").asText();
        String summary = result.path("summary").asText();
        if (start < 0 || start > 100 || end < 0 || end > 100 || amount < -100 || amount > 100 ||
                !Set.of("IMPROVED", "WORSENED", "STEADY").contains(status) || summary.isBlank()) {
            throw new IllegalStateException("AI 요약 응답의 필드가 올바르지 않습니다.");
        }
        return new SummaryResult(start, end, amount, status, summary);
    }

    // [12/2 추가] 검사를 통과한 AI 요약 값 묶음 (record : 값만 담는 간단한 클래스)
    private record SummaryResult(int start, int end, int amount, String status, String summary) {}

    /**
     * [12/2 추가] 대화가 끝날 때 수면모드가 켜져 있는지 보고 종료 사유를 정합니다.
     *   - 수면모드 켜짐 = 이 회원에게 아직 끝나지 않은 휴식 기록(rest_sessions.ended_at 이 NULL)이 있음
     *     [12/3 수정] 단, 이 대화가 시작된 뒤(chatStartedAt 이후)에 켠 휴식만 봄
     *       (수면모드를 안 끄고 앱을 닫아 '진행 중'으로 남은 예전 휴식은 무시 → 그 경우 IDLE)
     *     → "REST_MODE"
     *     → 그 휴식이 그날 밤 "첫 수면모드"면 잠든 시각(sleep_records.sleep_started_at)을 대화 종료 시각으로 고침
     *        (앱이 수면모드에 들어갈 때 넣은 임시값을 더 정확한 값으로 바꿈)
     *     → 두 번째 이후 수면모드면 잠든 시각은 그대로 (그날 밤 처음 잠든 시각 유지)
     *   - 수면모드 꺼짐 → "IDLE"
     * 잠든 시각은 값만 바꾸면 트랜잭션이 끝날 때 JPA 가 알아서 UPDATE 함 (변경 감지)
     */
    private String endReasonWithSleep(ChatSessionEntity session, LocalDateTime endedAt) {
        // [12/3] 대화방을 통째로 받아서 필요한 값을 꺼냄 (아래 휴식 조회는 그대로)
        Long userId = session.getUserId();                 // 회원 번호
        LocalDateTime chatStartedAt = session.getStartedAt(); // 이 대화가 시작된 시각
        RestSessionEntity rest = restSessionRepository
                .findTopByUser_UserIdAndEndedAtIsNullAndStartedAtGreaterThanEqualOrderByStartedAtDescRestIdDesc(
                        userId, chatStartedAt)
                .orElse(null);
        if (rest == null) {
            return "IDLE";
        }
        SleepRecordEntity sleepRecord = rest.getSleepRecord();
        // [12/3 추가] 수면모드 중에 끝난 대화 → 그날 밤 하룻밤 기록과 연결 (chat_sessions.sleep_id)
        //   첫 수면모드든 두 번째 이후든 같은 하룻밤 기록이라 항상 연결
        
        session.linkSleep(sleepRecord.getSleepId());
        boolean firstRestOfNight = !restSessionRepository
                .existsBySleepRecord_SleepIdAndRestIdLessThan(sleepRecord.getSleepId(), rest.getRestId());
        if (firstRestOfNight) {
            sleepRecord.updateTimes(endedAt, null); // 잠든 시각만 고침 (기상 시각은 null → 그대로)
        }
        return "REST_MODE";
    }

    public record SummarySnapshot(Long chatId, LocalDateTime lastUserAt, Long lastMessageId,
                                  List<Map<String, String>> messages, List<Map<String, Object>> emotionLogs) {}
}
