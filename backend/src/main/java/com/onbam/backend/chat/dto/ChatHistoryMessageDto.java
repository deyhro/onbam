package com.onbam.backend.chat.dto;

import java.time.LocalDateTime;

/** 채팅창에 보여줄, DB에 저장된 메시지 한 건. */
public record ChatHistoryMessageDto(
        Long messageId,
        Long chatId,
        String sender,
        String content,
        String inputType,
        String characterType,
        LocalDateTime createdAt,
        Integer sleepStabilityScore
) {}
