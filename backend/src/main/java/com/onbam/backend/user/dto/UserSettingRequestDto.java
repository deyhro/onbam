package com.onbam.backend.user.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalTime;
import java.util.List;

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

    // 요일별 취침/기상 시각: 월~일 순서 7칸, 각 칸은 "HH:MM" 또는 null (null = 그 요일 알람 없음)
    // 예: ["23:30","23:30","23:30","23:30","23:30",null,null]
    //
    // @Size(min = 7, max = 7) : 칸 수가 정확히 7개인지 검사
    // List<@Pattern(...) String> : 칸 안의 글자 하나하나가 "HH:MM"인지 검사 (null 칸은 통과)
    // 정규식 ([01]\d|2[0-3]):[0-5]\d : 시는 00~23, 분은 00~59
    //
    // ★ 두 목록을 같이 보내야 하는지, null 위치가 같은지는 Service에서 검사함
    @Size(min = 7, max = 7, message = "요일별 취침 시각은 7개(월~일)여야 합니다.")
    private List<@Pattern(regexp = "([01]\\d|2[0-3]):[0-5]\\d",
                          message = "취침 시각은 HH:MM 형식입니다.") String> bedTimes;

    @Size(min = 7, max = 7, message = "요일별 기상 시각은 7개(월~일)여야 합니다.")
    private List<@Pattern(regexp = "([01]\\d|2[0-3]):[0-5]\\d",
                          message = "기상 시각은 HH:MM 형식입니다.") String> wakeupTimes;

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
