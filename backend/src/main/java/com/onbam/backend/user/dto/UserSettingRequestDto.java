package com.onbam.backend.user.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalTime;

// 설정 생성/수정 요청에 같이 사용
// 수정할 때는 바꾸고 싶은 값만 보내면 됨 (예: { "darkModeYn": "Y" })
//
// @Pattern, @Min, @Max는 값이 "들어왔을 때만" 검사함 (null이면 통과)
@Getter
@NoArgsConstructor
public class UserSettingRequestDto {

    // 밤토리 캐릭터: 4개 중 하나만 허용
    @Pattern(regexp = "DANBAM|TANBAM|KKULBAM|BYEOLBAM",
             message = "캐릭터는 DANBAM, TANBAM, KKULBAM, BYEOLBAM 중 하나입니다.")
    private String characterType;

    // 목표 취침/기상 시각: JSON에 "23:30" 형식으로 보내면 자동으로 LocalTime으로 바뀜
    private LocalTime bedTime;
    private LocalTime wakeupTime;

    // 백색소음 종류: 4개 중 하나만 허용
    @Pattern(regexp = "RAIN|WAVE|WIND|FIRE",
             message = "백색소음은 RAIN, WAVE, WIND, FIRE 중 하나입니다.")
    private String noiseType;

    // 음량: 0~100
    @Min(value = 0, message = "음량은 0 이상입니다.")
    @Max(value = 100, message = "음량은 100 이하입니다.")
    private Integer noiseVolume;

    // 토글 3개: Y 또는 N만 허용
    @Pattern(regexp = "Y|N", message = "취침 알림은 Y 또는 N입니다.")
    private String bedAlarmYn;

    @Pattern(regexp = "Y|N", message = "기상 알림은 Y 또는 N입니다.")
    private String wakeupAlarmYn;

    @Pattern(regexp = "Y|N", message = "다크모드는 Y 또는 N입니다.")
    private String darkModeYn;
}
