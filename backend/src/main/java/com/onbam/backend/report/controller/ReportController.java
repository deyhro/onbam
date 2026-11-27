package com.onbam.backend.report.controller;

import com.onbam.backend.report.dto.DailyReportResponseDto;
import com.onbam.backend.report.dto.MonthlyReportResponseDto;
import com.onbam.backend.report.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.YearMonth;

// 리포트 API (월별 달력 · 일별 상세)
// 주소 앞부분은 모두 /api/users/{userId}/reports
// 프론트 features/report/api.ts 가 부르는 주소와 같음
@RestController
@RequestMapping("/api/users/{userId}/reports") // {userId} : 주소 안에 들어가는 회원 번호
@RequiredArgsConstructor
public class ReportController {

    private final ReportService reportService;

    // 1. 월별 리포트 : GET /api/users/1006/reports/monthly?month=2026-11
    // @RequestParam : 주소 ? 뒤의 값(month)을 꺼냄
    // @DateTimeFormat(pattern = "yyyy-MM") : "2026-11" 같은 글자를 YearMonth(연·월)로 바꾸는 형식 지정
    //   형식이 틀리면(예: 2026-13, 2026/11) 스프링이 자동으로 400 응답
    @GetMapping("/monthly")
    public ResponseEntity<MonthlyReportResponseDto> getMonthly(
            @AuthenticationPrincipal Long loginUserId,  // 토큰에서 꺼낸 로그인한 회원 번호
            @PathVariable Long userId,                  // 주소의 {userId} 값을 꺼냄
            @RequestParam @DateTimeFormat(pattern = "yyyy-MM") YearMonth month) {
        checkOwner(loginUserId, userId);                // 본인 리포트인지 먼저 확인
        return ResponseEntity.ok(reportService.getMonthly(userId, month));
    }

    // 2. 일별 리포트 : GET /api/users/1006/reports/daily?date=2026-11-23
    // @DateTimeFormat(iso = DATE) : "2026-11-23" 같은 글자를 LocalDate 로 바꾸는 형식 지정
    @GetMapping("/daily")
    public ResponseEntity<DailyReportResponseDto> getDaily(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long userId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        checkOwner(loginUserId, userId);
        return ResponseEntity.ok(reportService.getDaily(userId, date));
    }

    // 공통 : 주소의 회원 번호가 로그인한 본인이 아니면 403 (남의 리포트는 볼 수 없음)
    //   SleepController · RoutineController 의 checkOwner 와 같은 규칙
    private void checkOwner(Long loginUserId, Long userId) {
        if (!userId.equals(loginUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 정보만 사용할 수 있습니다.");
        }
    }
}