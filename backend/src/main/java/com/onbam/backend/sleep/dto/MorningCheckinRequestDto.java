package com.onbam.backend.sleep.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 아침 체크인(수면 만족도) 저장 요청 : PUT /api/sleep-records/{sleepId}/morning-checkin
// 프론트가 보내는 모양 : { "satisfaction": 78 }
//
// 검사 3개 (하나라도 어기면 Controller 의 @Valid 가 막고 400 응답)
//   @NotNull : 값이 없으면 안 됨
//   @Min(0) / @Max(100) : 0 ~ 100 점만 허용 (DB CHECK 0~100 과 같은 범위, DB는 마지막 안전망)
@Getter
@NoArgsConstructor
public class MorningCheckinRequestDto {

    @NotNull(message = "수면 만족도를 보내 주세요.")
    @Min(value = 0, message = "수면 만족도는 0 이상입니다.")
    @Max(value = 100, message = "수면 만족도는 100 이하입니다.")
    private Integer satisfaction;   // int 가 아니라 Integer : 값이 안 오면 null → @NotNull 이 잡아냄
}
