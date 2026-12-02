package com.onbam.backend.chat.controller;

import tools.jackson.databind.JsonNode;
import com.onbam.backend.chat.dto.ChatActivityRequestDto;
import com.onbam.backend.chat.dto.ChatActivityResponseDto;
import com.onbam.backend.chat.dto.ChatEndResponseDto;
import com.onbam.backend.chat.dto.ChatHistoryResponseDto;
import com.onbam.backend.chat.dto.ChatTurnRequestDto;
import com.onbam.backend.chat.dto.ChatTurnResponseDto;
import com.onbam.backend.chat.dto.ChatSpeechRequestDto;
import com.onbam.backend.chat.service.ChatService;
import com.onbam.backend.chat.service.ChatSpeechService;
import com.onbam.backend.chat.service.ChatSummaryClient;
import jakarta.validation.Valid;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {
    private static final Logger log = LoggerFactory.getLogger(ChatController.class);
    private final ChatService chatService;
    private final ChatSummaryClient chatSummaryClient; // [12/2 추가] 사용자 종료 때 AI 요약 요청
    private final ChatSpeechService chatSpeechService;

    @GetMapping("/messages")
    public ChatHistoryResponseDto getMessages(
            @AuthenticationPrincipal Long loginUserId,
            @RequestParam(required = false) Long beforeId,
            @RequestParam(defaultValue = "50") int limit) {
        return chatService.getMessages(loginUserId, beforeId, limit);
    }

    @PostMapping("/activity")
    public ChatActivityResponseDto recordActivity(
            @AuthenticationPrincipal Long loginUserId,
            @Valid @RequestBody ChatActivityRequestDto request) {
        return chatService.recordActivity(loginUserId, request);
    }

    @PostMapping("/turns")
    public ResponseEntity<ChatTurnResponseDto> saveTurn(
            @AuthenticationPrincipal Long loginUserId,
            @Valid @RequestBody ChatTurnRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(chatService.saveTurn(loginUserId, request));
    }

    /**
     * [12/2 추가] 사용자가 직접 대화를 끝냄 (앱에서 대화창 닫기 / 바깥 누르기 / 새 채팅) → end_reason = USER_END
     *   POST /api/chat/end (Body 없음, 로그인한 본인의 "지금 하고 있는" 대화만 끝냄)
     *   순서 : ① DB 에서 대화 내용 읽기 → ② AI 서버에 요약 요청 → ③ 요약과 함께 종료 저장
     *   ①, ③ 은 각각 짧은 DB 작업(트랜잭션), ② 는 그 사이 (AI 를 기다리는 몇 초 동안 DB 를 잡고 있지 않게)
     *   ※ 이 순서를 ChatService 안의 한 메서드로 묶으면 @Transactional 이 적용되지 않아서 (같은 클래스 안 호출)
     *     자동 종료(IdleChatScheduler)처럼 바깥에서 차례로 부름
     */
    @PostMapping("/end")
    public ChatEndResponseDto endChat(@AuthenticationPrincipal Long loginUserId) {
        ChatService.SummarySnapshot snapshot = chatService.snapshotForUserEnd(loginUserId);
        if (snapshot == null) {
            return new ChatEndResponseDto(null, false); // 끝낼 대화가 없음
        }
        JsonNode result;
        try {
            result = chatSummaryClient.summarize(snapshot);
        } catch (IOException | RuntimeException error) {
            // AI 요약 실패 → 대화는 열어 둔 채 오류 (33분 뒤 자동 종료가 다시 시도함)
            log.warn("대화 {} 사용자 종료 요약 실패: {}", snapshot.chatId(), error.toString());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "대화 요약에 실패했습니다. 잠시 후 자동으로 종료됩니다.");
        }
        boolean ended = chatService.finishByUser(snapshot, result);
        return new ChatEndResponseDto(snapshot.chatId(), ended);
    }

    @PostMapping(value = "/speech", produces = "audio/mpeg")
    public ResponseEntity<byte[]> speech(
            @AuthenticationPrincipal Long loginUserId,
            @Valid @RequestBody ChatSpeechRequestDto request) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("audio/mpeg"))
                .header("Cache-Control", "no-store")
                .body(chatSpeechService.synthesize(request));
    }
}
