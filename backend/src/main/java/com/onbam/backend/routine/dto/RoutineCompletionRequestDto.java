package com.onbam.backend.routine.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 완료 표시·취소 요청
// 예) PUT /api/users/1002/routines/3/completions/2026-11-25   { "done": true }
@Getter
@NoArgsConstructor
public class RoutineCompletionRequestDto {

    // true = 완료 표시 / false = 완료 취소
    // boolean(소문자)이 아니라 Boolean(대문자)을 쓴 이유 :
    //   값을 안 보냈을 때 null로 들어와야 @NotNull로 400을 낼 수 있음 (boolean이면 false로 바뀌어 버림)
    @NotNull(message = "done(true / false)을 보내 주세요.")
    private Boolean done;
}
