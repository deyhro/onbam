package com.onbam.backend.routine.dto;

import com.onbam.backend.routine.entity.RoutineListEntity;
import lombok.Getter;

// 루틴 한 건 응답 (목록 조회, 직접 추가, 선택 저장 응답에서 같이 사용)
// 예) { "routineId": 3, "kind": "bed", "label": "잠자리 포근하게 정돈하기",
//       "custom": false, "selected": true, "order": 1, "done": true }
@Getter
public class RoutineResponseDto {

    private final Long routineId;    // 루틴 번호 (routine_no) : 추천 1~20, 직접 추가는 21번부터 자동 번호
    private final String kind;       // 프론트 표현 : bed(취침 전) / wake(기상 후)
    private final String label;      // 루틴 이름 (routine_name)
    private final String emoji;      // 루틴 이모지 (routine_emoji) : 직접 추가 루틴만, 추천 루틴·안 고른 경우 null
    private final boolean custom;    // 직접 추가한 루틴이면 true (routine_add = 'Y')
    private final boolean selected;  // 고른 루틴(choose_routine_list에 있음)이면 true
    private final Integer order;     // 고른 루틴의 순서 (1부터). 안 골랐으면 null
    private final boolean done;      // 요청한 날짜에 완료했으면 true

    // Entity + 고른 순서 + 완료 여부 → 응답 DTO
    // order : 고른 루틴이면 순서 숫자, 안 골랐으면 null을 넘김 → selected도 여기서 같이 정해짐
    public RoutineResponseDto(RoutineListEntity routine, Integer order, boolean done) {
        this.routineId = routine.getRoutineNo();
        this.kind = "NIGHT".equals(routine.getRoutineType()) ? "bed" : "wake"; // DB 값 → 프론트 값
        this.label = routine.getRoutineName();
        this.emoji = routine.getRoutineEmoji();
        this.custom = "Y".equals(routine.getRoutineAdd());
        this.selected = (order != null);
        this.order = order;
        this.done = done;
    }
}
