package com.onbam.backend.chat.dto;

import jakarta.validation.constraints.NotBlank;

/** 발화 내용 없이 사용자 활동 시각만 서버에 기록합니다. */
public record ChatActivityRequestDto(@NotBlank String characterType) {}
