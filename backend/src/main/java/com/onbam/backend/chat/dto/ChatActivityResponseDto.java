package com.onbam.backend.chat.dto;

import java.time.LocalDateTime;

/** 새 세션이면 chatId가 null이고, 답변 성공 후 세션을 만듭니다. */
public record ChatActivityResponseDto(Long chatId, LocalDateTime occurredAt) {}
