package com.onbam.backend.report.dto;

import lombok.Getter;

import java.util.List;

// 월별 리포트 응답 전체
// 프론트 features/report/api.ts 의 MonthlyReportResponse 와 같은 이름으로 맞춤
//   { "month": "2026-11", "days": [ { "date": ..., "score": ..., "recoveryAmount": ... }, ... ] }
@Getter
public class MonthlyReportResponseDto {

    private final String month;                    // 조회한 달 "2026-11"
    private final List<MonthlyReportDayDto> days;  // 기록이 있는 날들 (날짜 순서)

    public MonthlyReportResponseDto(String month, List<MonthlyReportDayDto> days) {
        this.month = month;
        this.days = days;
    }
}