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

        // 수면 사운드 종류: S001 ~ S006 중 하나만 허용
    // (프론트의 "끄기"는 기기에서만 처리하므로 서버에는 보내지 않음)
    // 정규식 S00[1-6] : "S00" 다음에 숫자 1~6 중 하나 → S001 ~ S006 만 통과
    @Pattern(regexp = "S00[1-6]",
             message = "수면 사운드는 S001 ~ S006 중 하나입니다.")
    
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
