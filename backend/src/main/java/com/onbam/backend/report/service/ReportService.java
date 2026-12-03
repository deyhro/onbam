package com.onbam.backend.report.service;

import com.onbam.backend.chat.entity.ChatMessageEntity;
import com.onbam.backend.chat.entity.ChatSessionEntity;
import com.onbam.backend.chat.repository.ChatMessageRepository;
import com.onbam.backend.chat.repository.ChatRepository;
import com.onbam.backend.emotion.entity.EmotionEntity;
import com.onbam.backend.emotion.repository.EmotionRepository;
import com.onbam.backend.report.dto.DailyConversationDto;
import com.onbam.backend.report.dto.DailyReportResponseDto;
import com.onbam.backend.report.dto.DailyRoutineDto;
import com.onbam.backend.report.dto.MonthlyReportDayDto;
import com.onbam.backend.routine.entity.RoutineDailyLogEntity;
import com.onbam.backend.routine.repository.RoutineDailyLogRepository;
import com.onbam.backend.report.dto.MonthlyReportResponseDto;
import com.onbam.backend.sleep.entity.MorningCheckinEntity;
import com.onbam.backend.sleep.repository.MorningCheckinRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

// 리포트(월별 달력 · 일별 상세) 계산을 맡는 클래스
// @Service : 판단과 조립을 하는 클래스라는 표시 → 스프링이 자동으로 만들어 관리
// @RequiredArgsConstructor : 아래 final 필드들을 스프링이 자동으로 넣어 줌 (의존성 주입)
@Service
@RequiredArgsConstructor
public class ReportService {

    // 하루가 시작되는 시각 = 낮 12시 (정오 규칙, 수면 기록 sleep_date 와 같은 기준)
    //   예) 11/23 리포트 = 11/23 12:00 ~ 11/24 11:59 에 "시작한" 대화
    //   → 11/24 새벽 1:30 에 시작한 대화도 11/23 리포트에 들어감
    private static final LocalTime DAY_START = LocalTime.NOON;

    // [11/30 추가] 감정 변화(달력 점) 계산 기준 : 프론트 features/report/emotionRecovery.ts 와 같은 값
    //   회복 구간 40~60 = 잠들기에 도움이 되는 상태
    //   대화 끝이 대화 시작보다 회복 구간에 5 넘게 가까워지면 완화, 5 넘게 멀어지면 심화, 그 사이면 유지
    private static final int RECOVERY_MIN = 40;
    private static final int RECOVERY_MAX = 60;
    private static final int CHANGE_THRESHOLD = 5;

    // 감정 이름 : DB 한글 → 프론트 영어 (프론트 features/report/api.ts 주석과 같은 짝)
    //   LinkedHashMap : 넣은 순서를 기억하는 Map → 점수 6개도 이 순서로 나감
    private static final Map<String, String> EMOTION_KO_TO_EN = new LinkedHashMap<>();
    static {
        EMOTION_KO_TO_EN.put("기쁨", "happy");
        EMOTION_KO_TO_EN.put("분노", "anger");
        EMOTION_KO_TO_EN.put("슬픔", "sad");
        EMOTION_KO_TO_EN.put("상처", "disgust");
        EMOTION_KO_TO_EN.put("불안", "fear");
        EMOTION_KO_TO_EN.put("당황", "surprise");
    }

    // 테이블을 조회할 창구들 (5단계에서 조회 메서드를 추가한 Repository)
    private final ChatRepository chatRepository;                     // chat_sessions
    private final ChatMessageRepository chatMessageRepository;       // chat_messages
    private final EmotionRepository emotionRepository;               // emotion_analyses
    private final MorningCheckinRepository morningCheckinRepository; // morning_checkins (+ sleep_records)
    private final RoutineDailyLogRepository routineDailyLogRepository; // [11/27 추가] routine_daily_log (날짜별 루틴 기록)
    // JSON 글자(all_scores) → Java Map 으로 바꿔 주는 도구 (스프링이 미리 만들어 둔 것을 받아 씀)
    private final JsonMapper jsonMapper;

    // ===== 1. 월별 리포트 =====
    // GET /api/users/{userId}/reports/monthly?month=2026-11
    // 달력에 보일 날 = 수면 만족도가 있거나, 종료된 대화가 있는 날
    @Transactional(readOnly = true) // 조회만 하므로 읽기 전용
    public MonthlyReportResponseDto getMonthly(Long userId, YearMonth month) {

        LocalDate firstDay = month.atDay(1);       // 예) 2026-11-01
        LocalDate lastDay = month.atEndOfMonth();  // 예) 2026-11-30

        // ① 날짜별 수면 만족도
        //   하루에 기록이 여러 개면 "마지막 기록"의 만족도 (11/27 결정)
        //   → 조회 결과가 날짜순 · 기록 번호순이라, 같은 날짜를 덮어쓰면 마지막 기록 값이 남음
        Map<LocalDate, Integer> scoreByDate = new HashMap<>();
        for (MorningCheckinEntity checkin :
                morningCheckinRepository.findCheckinsForReport(userId, firstDay, lastDay)) {
            scoreByDate.put(checkin.getSleepRecord().getSleepDate(), (int) checkin.getSatisfaction());
        }

        // ② 날짜별 회복 정도
        //   하루에 대화가 여러 번이면 "마지막으로 종료된 대화"의 회복 정도 (11/26 결정)
        //   → 조회 결과가 시작 시각 순서라, 같은 날짜를 덮어쓰면 마지막 대화 값이 남음
        //   (AI 값이 아직 안 온 대화면 null 이 남음)
        Map<LocalDate, Integer> recoveryByDate = new HashMap<>();
        // [11/30 추가] 날짜별 "마지막으로 종료된 대화" (감정 변화 계산용, 같은 덮어쓰기 방식)
        Map<LocalDate, ChatSessionEntity> lastSessionByDate = new HashMap<>();
        List<ChatSessionEntity> sessions = findEndedSessions(userId, firstDay, lastDay);
        for (ChatSessionEntity session : sessions) {
            LocalDate date = reportDateOf(session.getStartedAt());
            recoveryByDate.put(date, toInteger(session.getRecoveryScore()));
            lastSessionByDate.put(date, session);
        }

        // [11/30 추가] ②-1 날짜별 감정 변화 (달력 점 : worse / same / better)
        //   그날 마지막 대화의 첫 감정 → 마지막 감정으로 계산 (일별 리포트의 start / end 와 같은 감정)
        //   마지막 대화에 감정 분석이 없으면 null (앞 대화로 대신하지 않음 = 프론트와 같은 규칙)
        Map<LocalDate, String> changeByDate = new HashMap<>();
        if (!sessions.isEmpty()) { // 대화가 없는 달은 감정 조회를 건너뜀
            Map<Long, List<EmotionEntity>> emotionsByChat = findEmotionsByChat(new ArrayList<>(lastSessionByDate.values()));
            for (Map.Entry<LocalDate, ChatSessionEntity> pair : lastSessionByDate.entrySet()) {
                List<EmotionEntity> emotions = emotionsByChat.getOrDefault(pair.getValue().getChatId(), List.of());
                if (emotions.isEmpty()) {
                    continue; // 감정 분석이 없는 대화 → change 없음 (get 하면 null)
                }
                changeByDate.put(pair.getKey(), toChange(emotions.get(0), emotions.get(emotions.size() - 1)));
            }
        }

        // ③ 두 목록에 나온 날짜를 합쳐서 날짜순으로 하루 한 칸씩 만들기
        //   TreeSet : 중복 없이 + 자동으로 정렬되는 모음 (날짜가 빠른 순)
        TreeSet<LocalDate> dates = new TreeSet<>(scoreByDate.keySet());
        dates.addAll(recoveryByDate.keySet());

        List<MonthlyReportDayDto> days = new ArrayList<>();
        for (LocalDate date : dates) {
            // get : 값이 없으면 null (예: 만족도는 있는데 대화가 없는 날 → recoveryAmount = null)
            days.add(new MonthlyReportDayDto(date, scoreByDate.get(date), recoveryByDate.get(date), changeByDate.get(date)));
        }

        // month.toString() → "2026-11"
        return new MonthlyReportResponseDto(month.toString(), days);
    }

    // ===== 2. 일별 리포트 =====
    // GET /api/users/{userId}/reports/daily?date=2026-11-23
    // 그날의 수면 만족도 + 그날 종료된 대화 목록 (대화마다 감정 · 점수 · 요약 · 회복 정도)
    // [11/27 추가] + 그날 루틴 기록 (취침 · 기상 루틴 목록과 실천 여부)
    @Transactional(readOnly = true)
    public DailyReportResponseDto getDaily(Long userId, LocalDate date) {

        // ① 그날 수면 만족도 (기록이 여러 개면 마지막 기록 값, 없으면 null)
        Integer score = null;
        for (MorningCheckinEntity checkin : morningCheckinRepository.findCheckinsForReport(userId, date, date)) {
            score = (int) checkin.getSatisfaction(); // 기록 번호순이라 마지막 값이 남음
        }

        // [11/27 추가] 그날 루틴 기록 (대화가 없는 날에도 보여야 해서 대화보다 먼저 조회)
        Map<String, List<DailyRoutineDto>> routines = findRoutines(userId, date);

        // ② 그날 종료된 대화들 (시작 시각 순서)
        List<ChatSessionEntity> sessions = findEndedSessions(userId, date, date);
        if (sessions.isEmpty()) {
            return new DailyReportResponseDto(date, score, List.of(), routines); // 대화가 없는 날 → 빈 목록 []
        }
    
        
        // ③ 대화별 감정 분석 결과를 "보낸 순서대로" 모으기
        Map<Long, List<EmotionEntity>> emotionsByChat = findEmotionsByChat(sessions);

        // ④ 대화 하나 = DTO 하나
        List<DailyConversationDto> conversations = new ArrayList<>();
        for (ChatSessionEntity session : sessions) {
            // getOrDefault : 감정 분석이 하나도 없는 대화면 빈 목록
            List<EmotionEntity> emotions = emotionsByChat.getOrDefault(session.getChatId(), List.of());
            EmotionEntity first = emotions.isEmpty() ? null : emotions.get(0);                  // 대화 전 감정
            EmotionEntity last = emotions.isEmpty() ? null : emotions.get(emotions.size() - 1);  // 대화 후 감정

            conversations.add(new DailyConversationDto(
                    session.getCharacterType(),            // bamtori
                    session.getStartedAt(),                // startedAt [11/30 추가] 대화 시작 시각 (날짜 + 24시 기준)
                    toEmotionName(first),                  // start
                    toEmotionName(last),                   // end
                    toScores(first),                       // startScores
                    toScores(last),                        // endScores
                    toInteger(session.getRecoveryScore()), // recoveryAmount
                    session.getSummary(),                  // summary
                    toInteger(session.getStartStabilityScore()), // [12/3 추가] startStabilityScore (감정 완화 차트)
                    toInteger(session.getEndStabilityScore())));  // [12/3 추가] endStabilityScore
        }

        return new DailyReportResponseDto(date, score, conversations, routines);
    }

    // ===== [11/27 추가] 공통 : 그날 루틴 기록 → 취침(bed) / 기상(wake) 으로 나누기 =====
    // 루틴 하루(routine_date) = 리포트 날짜 그대로 씀 (11/27 결정 ④ : 앱이 보낸 루틴 하루 기준)
    // 결과 예) { "bed": [루틴1, 루틴2], "wake": [] }  → 기록이 없는 날은 둘 다 빈 목록 []
    private Map<String, List<DailyRoutineDto>> findRoutines(Long userId, LocalDate date) {
        // LinkedHashMap : 넣은 순서 기억 → JSON 에서 항상 "bed" 다음 "wake"
        Map<String, List<DailyRoutineDto>> routines = new LinkedHashMap<>();
        routines.put("bed", new ArrayList<>());
        routines.put("wake", new ArrayList<>());

        // 그날 기록 전부 (순서대로) → DB 값 NIGHT / MORNING 을 프론트 값 bed / wake 로 나눠 담기
        for (RoutineDailyLogEntity dailyLog :
                routineDailyLogRepository.findByUser_UserIdAndRoutineDateOrderByRoutineOrderAscLogIdAsc(userId, date)) {
            String kind = "NIGHT".equals(dailyLog.getRoutineType()) ? "bed" : "wake";
            // 직접 추가 루틴을 지운 줄은 routine 이 null → 번호도 null (이름 · 이모지는 복사본으로 보임)
            Long routineId = dailyLog.getRoutine() == null ? null : dailyLog.getRoutine().getRoutineNo();
            routines.get(kind).add(new DailyRoutineDto(
                    routineId,
                    dailyLog.getRoutineName(),
                    dailyLog.getRoutineEmoji(),
                    dailyLog.getRoutineOrder(),
                    dailyLog.isDone()));
        }
        return routines;
    }

    // ===== 공통 : 날짜 범위(from ~ to)에 "시작한" 종료된 대화 =====
    // 정오 규칙 : from 날짜 12:00 이상 ~ (to 다음 날) 12:00 미만
    //   예) 11/23 하루      → 11/23 12:00 ~ 11/24 12:00
    //   예) 11월 한 달 전체 → 11/01 12:00 ~ 12/01 12:00
    private List<ChatSessionEntity> findEndedSessions(Long userId, LocalDate from, LocalDate to) {
        LocalDateTime start = from.atTime(DAY_START);
        LocalDateTime end = to.plusDays(1).atTime(DAY_START);
        return chatRepository.findEndedSessionsForReport(userId, start, end);
    }

    // ===== 공통 : 대화 시작 시각 → 리포트 날짜 (정오 전이면 전날) =====
    //   예) 11/24 01:30 → 11/23,  11/23 23:00 → 11/23
    private LocalDate reportDateOf(LocalDateTime startedAt) {
        if (startedAt.toLocalTime().isBefore(DAY_START)) {
            return startedAt.toLocalDate().minusDays(1);
        }
        return startedAt.toLocalDate();
    }

    // ===== 공통 : 대화별 감정 분석 결과 (메시지 보낸 순서대로) =====
    // 결과 예) { 1번 대화 : [불안, 슬픔],  2번 대화 : [슬픔, 기쁨] }
    private Map<Long, List<EmotionEntity>> findEmotionsByChat(List<ChatSessionEntity> sessions) {

        // 대화 번호 목록 → 그 대화들의 메시지 (보낸 시각 순서)
        List<Long> chatIds = sessions.stream().map(ChatSessionEntity::getChatId).toList();
        List<ChatMessageEntity> messages = chatMessageRepository.findByChatIdInOrderByCreatedAtAscMessageIdAsc(chatIds);
        if (messages.isEmpty()) {
            return Map.of();
        }

        // 메시지 번호 목록 → 감정 분석 결과, 메시지 번호로 바로 찾을 수 있게 Map 으로
        List<Long> messageIds = messages.stream().map(ChatMessageEntity::getMessageId).toList();
        Map<Long, EmotionEntity> emotionByMessage = new HashMap<>();
        for (EmotionEntity emotion : emotionRepository.findByMessageIdIn(messageIds)) {
            emotionByMessage.put(emotion.getMessageId(), emotion);
        }

        // 메시지 순서대로 돌면서, 감정이 있는 메시지만 그 대화 목록에 붙임 (AI 메시지는 감정이 없어서 건너뜀)
        Map<Long, List<EmotionEntity>> result = new HashMap<>();
        for (ChatMessageEntity message : messages) {
            EmotionEntity emotion = emotionByMessage.get(message.getMessageId());
            if (emotion != null) {
                // computeIfAbsent : 그 대화 목록이 아직 없으면 새로 만들고, 있으면 그 목록에 추가
                result.computeIfAbsent(message.getChatId(), id -> new ArrayList<>()).add(emotion);
            }
        }
        return result;
    }

    // ===== 공통 : 감정 이름 한글 → 영어 (예: "불안" → "fear") =====
    // 감정 분석이 없거나, 모르는 이름이면 null (프론트는 null 을 "감정 없음"으로 처리)
    private String toEmotionName(EmotionEntity emotion) {
        if (emotion == null) {
            return null;
        }
        return EMOTION_KO_TO_EN.get(emotion.getEmotionLabel());
    }

    // ===== 공통 : 감정 점수 6개 (all_scores JSON) → 영어 이름 + 0~100 정수 =====
    // DB  : {"기쁨": 0.03, "불안": 0.82, ...}   (한글 이름, 0~1 소수)
    // 결과 : {"happy": 3, "fear": 82, ...}       (영어 이름, 0~100 정수 → 육각형 그래프 점수)
    private Map<String, Integer> toScores(EmotionEntity emotion) {
        if (emotion == null) {
            return null;
        }

        Map<String, Double> raw;
        try {
            // JSON 글자를 Map<String, Double> 로 읽기
            //   TypeReference : "이런 모양(이름 → 소수)으로 읽어 달라"고 알려 주는 표시
            raw = jsonMapper.readValue(emotion.getAllScores(), new TypeReference<Map<String, Double>>() {});
        } catch (JacksonException e) {
            return null; // JSON 모양이 깨져 있으면 그래프 점수는 비워서 보냄 (리포트 전체가 실패하지 않게)
        }

        // 6가지 감정을 정해진 순서로, 없는 감정은 0점
        Map<String, Integer> scores = new LinkedHashMap<>();
        for (Map.Entry<String, String> pair : EMOTION_KO_TO_EN.entrySet()) {
            Double value = raw.getOrDefault(pair.getKey(), 0.0);
            // ×100 후 반올림 (예: 0.8200 → 82)
            scores.put(pair.getValue(), (int) Math.round(value * 100));
        }
        return scores;
    }

    // ===== [11/30 추가] 공통 : 대화 한 번의 감정 변화 (첫 감정 → 마지막 감정) =====
    // 프론트 features/report/emotionRecovery.ts 의 conversationChange 와 같은 계산
    //   ① 감정 6개 점수(0~100) 중 가장 큰 값 = 그 순간 감정의 세기
    //   ② 회복 구간(40~60)까지 거리 : 60 보다 크면 (값 - 60), 40 보다 작으면 (40 - 값), 구간 안이면 0
    //   ③ (끝 거리 - 시작 거리) 가 -5 보다 작으면 완화, 5 보다 크면 심화, 그 사이(-5 ~ 5)면 유지
    //   예) 시작 불안 82 (거리 22) → 끝 기쁨 55 (거리 0) : 0 - 22 = -22 → "better"(완화)
    // 점수를 읽을 수 없으면 null
    private String toChange(EmotionEntity first, EmotionEntity last) {
        Integer startLevel = strongestLevel(first);
        Integer endLevel = strongestLevel(last);
        if (startLevel == null || endLevel == null) {
            return null;
        }
        int diff = recoveryDistance(endLevel) - recoveryDistance(startLevel);
        if (diff < -CHANGE_THRESHOLD) {
            return "better";
        }
        if (diff > CHANGE_THRESHOLD) {
            return "worse";
        }
        return "same";
    }

    // 감정 6개 점수(toScores 결과, 0~100) 중 가장 큰 값, 점수가 없으면 null
    private Integer strongestLevel(EmotionEntity emotion) {
        Map<String, Integer> scores = toScores(emotion);
        if (scores == null || scores.isEmpty()) {
            return null;
        }
        return Collections.max(scores.values()); // Collections.max : 목록에서 가장 큰 값
    }

    // 회복 구간(40~60)까지 거리 (구간 안이면 0)
    private int recoveryDistance(int level) {
        return Math.max(0, Math.max(level - RECOVERY_MAX, RECOVERY_MIN - level));
    }

    // ===== 공통 : Byte(DB TINYINT) → Integer (null 이면 null 그대로) =====
    private Integer toInteger(Byte value) {
        return value == null ? null : value.intValue();
    }
}