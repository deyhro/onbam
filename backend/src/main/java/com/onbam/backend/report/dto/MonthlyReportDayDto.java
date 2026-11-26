package com.onbam.backend.report.dto;

import lombok.Getter;

import java.time.LocalDate;

// 월별 리포트의 "하루 한 칸" (달력 한 칸에 들어갈 값)
// 프론트 features/report/api.ts 의 MonthlyReportDay 와 같은 이름으로 맞춤
//   { "date": "2026-11-23", "score": 80, "recoveryAmount": 75 }
// 수면 만족도나 종료된 대화가 있는 날만 만들어짐 (아무 기록도 없는 날은 목록에 넣지 않음)
@Getter
public class MonthlyReportDayDto {

    private final LocalDate date;          // 리포트 날짜 (정오 규칙으로 정한 날짜) → JSON 에서 "2026-11-23"
    private final Integer score;           // 수면 만족도 0~100 (morning_checkins.satisfaction), 없으면 null
    private final Integer recoveryAmount;  // 그날 "마지막으로 종료된 대화"의 회복 정도 0~100 (chat_sessions.recovery_score), 없으면 null

    // Service 가 계산해 둔 값 3개를 그대로 담음
    public MonthlyReportDayDto(LocalDate date, Integer score, Integer recoveryAmount) {
        this.date = date;
        this.score = score;
        this.recoveryAmount = recoveryAmount;
    }
}