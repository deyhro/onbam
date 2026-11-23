package com.onbam.backend.sleep.controller;

import com.onbam.backend.sleep.dto.HomeResponseDto;
import com.onbam.backend.sleep.dto.MorningCheckinRequestDto;
import com.onbam.backend.sleep.dto.MorningCheckinResponseDto;
import com.onbam.backend.sleep.dto.RestSessionEndRequestDto;
import com.onbam.backend.sleep.dto.RestSessionResponseDto;
import com.onbam.backend.sleep.dto.RestSessionStartRequestDto;
import com.onbam.backend.sleep.dto.SleepRequestDto;
import com.onbam.backend.sleep.dto.SleepResponseDto;
import com.onbam.backend.sleep.service.SleepService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

// @RestController : 요청을 받아서 결과를 JSON으로 돌려주는 "입구" 클래스
// @RequiredArgsConstructor : sleepService 를 스프링이 자동으로 넣어 줌
@RestController
@RequiredArgsConstructor
public class SleepController {

    private final SleepService sleepService;

    // 메인 화면 데이터 조회
    // GET http://localhost:8081/api/users/1/home
    //
    // @GetMapping : GET 방식 요청을 이 주소로 받음
    // @PathVariable : 주소의 {userId} 자리에 들어온 값(예: 1)을 Long userId 로 꺼냄
    // ResponseEntity.ok(...) : 상태코드 200(성공)과 함께 DTO를 응답
    //                          → 스프링이 DTO를 JSON으로 자동 변환해서 보냄
    // @AuthenticationPrincipal : JwtAuthFilter 가 토큰에서 꺼내 등록한 "로그인한 회원 번호"를 받음
    @GetMapping("/api/users/{userId}/home")
    public ResponseEntity<HomeResponseDto> getHome(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long userId) {
        checkOwner(loginUserId, userId);   // 본인 데이터인지 먼저 확인
        return ResponseEntity.ok(sleepService.getHome(userId));
    }

    // ===== ★ 추가: 수면 기록 =====
    // 아래 주소들은 {userId} 가 없음 → 토큰의 회원 번호(loginUserId)로 "내 기록"을 다룸

    // 취침 기록 저장 : POST /api/sleep-records   (본문 없이 보내도 됨, 기준 날짜는 서버가 계산)
    // 201 : 새로 만들어짐 / 409 : 오늘 밤 기록이 이미 있음
    @PostMapping("/api/sleep-records")
    public ResponseEntity<SleepResponseDto> createSleepRecord(
            @AuthenticationPrincipal Long loginUserId) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(sleepService.createSleepRecord(loginUserId));
    }

    // 수면 기록 갱신 : PATCH /api/sleep-records/5   body { "wokeAt": "2026-11-24T07:00:00" }
    // @RequestBody : 요청 본문(JSON)을 SleepRequestDto 로 바꿔 줌
    @PatchMapping("/api/sleep-records/{sleepId}")
    public ResponseEntity<SleepResponseDto> updateSleepRecord(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long sleepId,
            @RequestBody SleepRequestDto request) {
        return ResponseEntity.ok(sleepService.updateSleepRecord(loginUserId, sleepId, request));
    }

    // 수면 기록 기간 조회 : GET /api/sleep-records?from=2026-11-01&to=2026-11-30
    // @RequestParam : 주소 ? 뒤의 값(from, to)을 꺼냄
    // @DateTimeFormat(iso = DATE) : "2026-11-01" 같은 글자를 LocalDate 로 바꾸는 형식 지정
    @GetMapping("/api/sleep-records")
    public ResponseEntity<List<SleepResponseDto>> getSleepRecords(
            @AuthenticationPrincipal Long loginUserId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        return ResponseEntity.ok(sleepService.getSleepRecords(loginUserId, from, to));
    }

    // ===== ★ 추가: 아침 체크인 =====
    // 수면 만족도 저장·수정 : PUT /api/sleep-records/5/morning-checkin   body { "satisfaction": 78 }
    // @Valid : MorningCheckinRequestDto 의 @NotNull @Min @Max 검사를 실행 (어기면 400)
    @PutMapping("/api/sleep-records/{sleepId}/morning-checkin")
    public ResponseEntity<MorningCheckinResponseDto> saveMorningCheckin(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long sleepId,
            @Valid @RequestBody MorningCheckinRequestDto request) {
        return ResponseEntity.ok(sleepService.saveMorningCheckin(loginUserId, sleepId, request));
    }

    // ===== ★ 추가: 휴식 모드 =====
    // 휴식 시작 : POST /api/rest-sessions   body { "sleepId": 5, "noiseType": "S004" }
    @PostMapping("/api/rest-sessions")
    public ResponseEntity<RestSessionResponseDto> startRest(
            @AuthenticationPrincipal Long loginUserId,
            @Valid @RequestBody RestSessionStartRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(sleepService.startRest(loginUserId, request));
    }

    // 휴식 종료 : PATCH /api/rest-sessions/2   body { "endedAt": "2026-11-24T07:00:00" }
    @PatchMapping("/api/rest-sessions/{restId}")
    public ResponseEntity<RestSessionResponseDto> endRest(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long restId,
            @Valid @RequestBody RestSessionEndRequestDto request) {
        return ResponseEntity.ok(sleepService.endRest(loginUserId, restId, request));
    }

    // 로그인한 회원 번호와 주소의 {userId} 가 다르면 403(남의 데이터 접근 금지)
    private void checkOwner(Long loginUserId, Long userId) {
        if (!userId.equals(loginUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 정보만 사용할 수 있습니다.");
        }
    }
}
