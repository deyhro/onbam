package com.onbam.backend.sleep.controller;

import com.onbam.backend.sleep.dto.HomeResponseDto;
import com.onbam.backend.sleep.service.SleepService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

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

    // 로그인한 회원 번호와 주소의 {userId} 가 다르면 403(남의 데이터 접근 금지)
    private void checkOwner(Long loginUserId, Long userId) {
        if (!userId.equals(loginUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 정보만 사용할 수 있습니다.");
        }
    }
}
