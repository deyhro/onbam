package com.onbam.backend.sleep.dto;

import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

// 수면 기록 갱신 요청 : PATCH /api/sleep-records/{sleepId}
// 프론트(features/sleep/api.ts)가 보내는 모양에 맞춤
//   수면 모드 시작 → { "sleepStartedAt": "2026-11-23T23:40:00" }
//   기상 알람 끔   → { "wokeAt": "2026-11-24T07:00:00" }
// 바꾸고 싶은 값만 보내면 됨 (안 보낸 값은 null → 기존 값 유지)
//
// @NoArgsConstructor : JSON → 객체 변환에 기본 생성자가 필요함
// @Getter            : Service 에서 request.getWokeAt() 처럼 값을 꺼낼 때 사용
@Getter
@NoArgsConstructor
public class SleepRequestDto {

    // 잠든 시각 (JSON "2026-11-23T23:40:00" → LocalDateTime 으로 자동 변환)
    private LocalDateTime sleepStartedAt;

    // 기상 확인 시각
    private LocalDateTime wokeAt;
}
