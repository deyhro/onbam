package com.onbam.backend.chat.dto;

import tools.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;

/** 챗봇 답변이 완성된 한 턴: 사용자 발화와 AI 답변을 함께 저장합니다. */
public record ChatTurnRequestDto(
        @NotBlank @Size(max = 1000) String userMessage,
        @NotBlank String assistantMessage,
        @NotBlank String characterType,
        @NotBlank String inputType,
        @NotNull JsonNode emotionAnalysis,
        Long chatId,
        @NotNull LocalDateTime userActivityAt
) {}
