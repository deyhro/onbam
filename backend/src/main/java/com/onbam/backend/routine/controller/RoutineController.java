package com.onbam.backend.routine.controller;

import com.onbam.backend.routine.dto.RoutineCompletionRequestDto;
import com.onbam.backend.routine.dto.RoutineCreateRequestDto;
import com.onbam.backend.routine.dto.RoutineResponseDto;
import com.onbam.backend.routine.dto.RoutineSelectionRequestDto;
import com.onbam.backend.routine.service.RoutineService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

// 루틴 API (취침 전 / 기상 후)
// 주소 앞부분은 모두 /api/users/{userId}/routines
// kind : bed(취침 전) / wake(기상 후)
@RestController
@RequestMapping("/api/users/{userId}/routines") // {userId} : 주소 안에 들어가는 회원 번호
@RequiredArgsConstructor
public class RoutineController {

    private final RoutineService routineService;

    // 1. 목록 조회 : GET /api/users/1002/routines?kind=bed&date=2026-11-25
    // @RequestParam : 주소 ? 뒤의 값(kind, date)을 꺼냄
    // @DateTimeFormat(iso = DATE) : "2026-11-25" 같은 글자를 LocalDate 로 바꾸는 형식 지정
    @GetMapping
    public ResponseEntity<List<RoutineResponseDto>> getList(
            @AuthenticationPrincipal Long loginUserId,       // 토큰에서 꺼낸 로그인한 회원 번호
            @PathVariable Long userId,                       // 주소의 {userId} 값을 꺼냄
            @RequestParam String kind,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        checkOwner(loginUserId, userId);                     // 본인 루틴인지 먼저 확인
        return ResponseEntity.ok(routineService.getList(userId, kind, date));
    }

    // 2. 직접 추가 : POST /api/users/1002/routines   body { "kind": "bed", "label": "물 한 잔" }
    @PostMapping
    public ResponseEntity<RoutineResponseDto> create(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long userId,
            @Valid @RequestBody RoutineCreateRequestDto request) {
        checkOwner(loginUserId, userId);
        return ResponseEntity.status(HttpStatus.CREATED)     // 201 : 새로 만들어짐
                .body(routineService.create(userId, request));
    }

    // 3. 직접 추가한 루틴 삭제 : DELETE /api/users/1002/routines/21
    @DeleteMapping("/{routineId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long userId,
            @PathVariable Long routineId) {
        checkOwner(loginUserId, userId);
        routineService.delete(userId, routineId);
        return ResponseEntity.noContent().build();           // 204 : 성공, 돌려줄 내용 없음
    }

        // 4. 고른 루틴·순서 저장 : PUT /api/users/1002/routines/selection?kind=bed&date=2026-11-27   body { "routineIds": [3, 21, 7] }
    // PUT : 목록을 통째로 바꿀 때 쓰는 방식
    // 응답은 목록 조회와 같은 모양 (date 기준 완료 여부 포함)
    // [11/27 추가] date : 앱이 계산한 '루틴 하루' (선택). 그날 기록(routine_daily_log)을 이 날짜로 맞춤
    //   required = false : 안 보내도 됨 → 안 보내면 서버 오늘 날짜 (프론트가 아직 안 보내도 지금처럼 동작)
    @PutMapping("/selection")
    public ResponseEntity<List<RoutineResponseDto>> saveSelection(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long userId,
            @RequestParam String kind,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody RoutineSelectionRequestDto request) {
        checkOwner(loginUserId, userId);
        LocalDate routineDate = (date != null) ? date : LocalDate.now(); // 안 보냈으면 서버 오늘 날짜
        return ResponseEntity.ok(
                routineService.saveSelection(userId, kind, request.getRoutineIds(), routineDate));
    }

    // 5. 완료 표시·취소 : PUT /api/users/1002/routines/3/completions/2026-11-25   body { "done": true }
    @PutMapping("/{routineId}/completions/{date}")
    public ResponseEntity<Void> setDone(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long userId,
            @PathVariable Long routineId,
            @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @Valid @RequestBody RoutineCompletionRequestDto request) {
        checkOwner(loginUserId, userId);
        routineService.setDone(userId, routineId, date, request.getDone());
        return ResponseEntity.noContent().build();           // 204
    }

    // 로그인한 회원 번호와 주소의 {userId} 가 다르면 403(남의 데이터 접근 금지)
    private void checkOwner(Long loginUserId, Long userId) {
        if (!userId.equals(loginUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 정보만 사용할 수 있습니다.");
        }
    }
}
