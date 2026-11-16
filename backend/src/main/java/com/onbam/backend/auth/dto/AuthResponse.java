package com.onbam.backend.auth.dto;

// 로그인 결과: 우리 서비스의 액세스 토큰과 신규 가입 여부
// isNewUser = true 이면 프론트는 설문(바탐이 선택)으로, false 이면 홈으로 이동
public record AuthResponse(String accessToken, boolean isNewUser, Long userId, String nick) {
}
