package com.onbam.backend.auth.dto;

// 로그인 결과: 우리 서비스의 액세스 토큰과 신규 가입 여부
// isNewUser = true 이면 프론트는 설문(바탐이 선택)으로, false 이면 홈으로 이동
// record : 값을 담기만 하는 클래스를 짧게 만드는 자바 문법 (JSON 응답으로 그대로 변환됨)
public record AuthResponse(String accessToken, boolean isNewUser, Long userId, String nick) {
}
