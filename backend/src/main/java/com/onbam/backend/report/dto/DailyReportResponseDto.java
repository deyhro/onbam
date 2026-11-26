package com.onbam.backend.report.dto;

import lombok.Getter;

import java.time.LocalDate;
import java.util.List;

// 일별 리포트 응답 전체
// 프론트 features/report/api.ts 의 DailyReportResponse 와 같은 이름으로 맞춤 (11/26 공유한 새 모양)
//   { "date": "2026-11-23", "score": 80, "conversations": [ {대화1}, {대화2} ] }
@Getter
public class DailyReportResponseDto {

    private final LocalDate date;                           // 조회한 날짜 → JSON 에서 "2026-11-23"
    private final Integer score;                            // 수면 만족도 0~100, 없으면 null
    private final List<DailyConversationDto> conversations; // 그날 종료된 대화들 (시작 시각 순서), 없으면 빈 목록 []

    public DailyReportResponseDto(LocalDate date, Integer score, List<DailyConversationDto> conversations) {
        this.date = date;
        this.score = score;
        this.conversations = conversations;
    }
}