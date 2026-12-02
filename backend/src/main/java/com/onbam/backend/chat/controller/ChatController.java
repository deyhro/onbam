package com.onbam.backend.chat.controller;

import com.onbam.backend.chat.dto.ChatActivityRequestDto;
import com.onbam.backend.chat.dto.ChatActivityResponseDto;
import com.onbam.backend.chat.dto.ChatHistoryResponseDto;
import com.onbam.backend.chat.dto.ChatTurnRequestDto;
import com.onbam.backend.chat.dto.ChatTurnResponseDto;
import com.onbam.backend.chat.dto.ChatSpeechRequestDto;
import com.onbam.backend.chat.service.ChatService;
import com.onbam.backend.chat.service.ChatSpeechService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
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

@RestController
@RequestMapping("/api/chat")
@RequiredArgsConstructor
public class ChatController {
    private final ChatService chatService;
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
