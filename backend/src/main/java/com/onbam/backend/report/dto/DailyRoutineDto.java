package com.onbam.backend.report.dto;

import lombok.Getter;

// 일별 리포트 안의 "그날 루틴 1개" (routine_daily_log 한 줄 = 이 DTO 하나)
// DailyReportResponseDto.routines 의 "bed"(취침) / "wake"(기상) 목록에 담김
//   { "routineId": 3, "label": "잠자리 포근하게 정돈하기", "emoji": null, "order": 1, "done": true }
@Getter
public class DailyRoutineDto {

    private final Long routineId; // 루틴 번호 (추천 1~20, 직접 추가 21~). 그 뒤에 지운 직접 추가 루틴이면 null
    private final String label;   // 그날 루틴 이름 (기록에 복사해 둔 이름)
    private final String emoji;   // 그날 이모지 (복사본). 추천 루틴 · 이모지를 안 고른 루틴은 null
    private final int order;      // 그날 순서 (1부터, 목록도 이 순서로 나감)
    private final boolean done;   // 그날 실천했으면 true → JSON 에서 "done": true

    // Service 가 routine_daily_log 한 줄에서 꺼낸 값을 받아서 그대로 담음
    public DailyRoutineDto(Long routineId, String label, String emoji, int order, boolean done) {
        this.routineId = routineId;
        this.label = label;
        this.emoji = emoji;
        this.order = order;
        this.done = done;
    }
}