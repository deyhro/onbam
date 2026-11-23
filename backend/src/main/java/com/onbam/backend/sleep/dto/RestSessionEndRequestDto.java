package com.onbam.backend.sleep.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

// 휴식 종료 요청 : PATCH /api/rest-sessions/{restId}
//   { "endedAt": "2026-11-24T07:00:00" }
//
// ※ 프론트는 지금 endReason 도 보내지만, 11/20 DB에서 삭제한 컬럼이라 받지 않음 (무시됨)
@Getter
@NoArgsConstructor
public class RestSessionEndRequestDto {

    // 휴식 종료 시각 (없으면 400)
    @NotNull(message = "휴식 종료 시각(endedAt)을 보내 주세요.")
    private LocalDateTime endedAt;
}
