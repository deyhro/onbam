package com.onbam.backend.sleep.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 휴식 시작 요청 : POST /api/rest-sessions
//   { "sleepId": 5, "noiseType": "S004" }   ← 소리를 끄고 자면 "noiseType": null
//
// ※ 프론트는 지금 startTrigger 도 보내지만, 11/20 DB에서 삭제한 컬럼이라 받지 않음
//   (DTO 에 없는 필드는 스프링이 그냥 무시함 → 오류 안 남)
@Getter
@NoArgsConstructor
public class RestSessionStartRequestDto {

    // 어느 하룻밤 기록의 휴식인지 (없으면 400)
    @NotNull(message = "하룻밤 기록 번호(sleepId)를 보내 주세요.")
    private Long sleepId;

    // 수면 사운드 : S001 ~ S006 만 허용, 끄기면 null
    // @Pattern 은 값이 "들어왔을 때만" 검사 → null(끄기)은 통과
    @Pattern(regexp = "S00[1-6]", message = "수면 사운드는 S001 ~ S006 중 하나입니다.")
    private String noiseType;
}
