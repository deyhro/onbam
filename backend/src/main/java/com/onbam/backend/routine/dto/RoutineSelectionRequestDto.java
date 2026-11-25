package com.onbam.backend.routine.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.util.List;

// 고른 루틴과 순서 저장 요청
// 예) PUT /api/users/1002/routines/selection?kind=bed   { "routineIds": [3, 21, 7] }
//     → 3번이 1번째, 21번이 2번째, 7번이 3번째
@Getter
@NoArgsConstructor
public class RoutineSelectionRequestDto {

    // @NotEmpty : null 이거나 빈 목록([])이면 400 → 최소 1개는 골라야 함
    // List<@NotNull Long> : 목록 안에 null 칸이 있으면 400
    @NotEmpty(message = "루틴을 최소 1개 골라 주세요.")
    private List<@NotNull(message = "루틴 번호가 비어 있습니다.") Long> routineIds;
}
