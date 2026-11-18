package com.onbam.backend.auth.controller;

import com.onbam.backend.auth.dto.AuthResponse;
import com.onbam.backend.auth.dto.GoogleLoginRequest;
import com.onbam.backend.auth.dto.KakaoLoginRequest;
import com.onbam.backend.auth.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// 로그인 요청을 받는 입구
// @RestController : 결과를 JSON 으로 응답하는 컨트롤러
// @RequestMapping : 이 클래스의 모든 주소는 /api/auth 로 시작
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    // POST /api/auth/google  { "idToken": "..." }
    // @Valid : GoogleLoginRequest 의 @NotBlank 검사를 실행
    // @RequestBody : 요청 본문(JSON)을 GoogleLoginRequest 로 변환
    @PostMapping("/google")
    public AuthResponse google(@Valid @RequestBody GoogleLoginRequest request) {
        return authService.loginWithGoogle(request.idToken());
    }

    // POST /api/auth/kakao  { "accessToken": "..." }
    // 카카오 액세스 토큰을 받아 로그인(없으면 가입) 처리
    @PostMapping("/kakao")
    public AuthResponse kakao(@Valid @RequestBody KakaoLoginRequest request) {
        return authService.loginWithKakao(request.accessToken());
    }
}
