package com.onbam.backend.routine.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 직접 루틴 추가 요청
// 예) POST /api/users/1002/routines   { "kind": "bed", "label": "물 한 잔", "emoji": "💧" }
@Getter
@NoArgsConstructor
public class RoutineCreateRequestDto {

    // 루틴 종류 : bed(취침 전) / wake(기상 후) 둘 중 하나만 허용 (없으면 400)
    @NotNull(message = "루틴 종류(kind)를 보내 주세요.")
    @Pattern(regexp = "bed|wake", message = "루틴 종류는 bed 또는 wake입니다.")
    private String kind;

    // 루틴 이름 : 빈 글자 금지, 최대 20자 (프론트 입력 제한 CUSTOM_ROUTINE_MAX = 20과 같음)
    // @NotBlank : null, "", "   "(공백만) 모두 막음
    @NotBlank(message = "루틴 이름을 입력해 주세요.")
    @Size(max = 20, message = "루틴 이름은 20자 이하입니다.")
    private String label;

    // 루틴 이모지 : 선택값 (없거나 빈 값이면 DB에 NULL로 저장)
    // @Size(max = 16) : 자바는 이모지 1개를 2~15칸으로 세고, MySQL은 1~10칸으로 셈 (자바가 더 길게 셈)
    //   → 자바에서 16칸 이하로 통과하면 DB VARCHAR(16)을 절대 넘지 않음
    // 이모지인지 아닌지는 프론트가 이미 1개만 골라 보내므로 서버는 길이만 검사
    @Size(max = 16, message = "이모지는 1개만 보낼 수 있습니다.")
    private String emoji;
}
