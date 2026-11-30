package com.onbam.backend.chat.dto;

/** 저장된 대화방과 두 메시지 번호. */
public record ChatTurnResponseDto(Long chatId, Long userMessageId, Long assistantMessageId) {}
