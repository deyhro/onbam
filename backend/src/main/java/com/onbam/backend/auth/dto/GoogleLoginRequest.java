package com.onbam.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

// 앱이 구글 로그인으로 받은 ID 토큰을 백엔드에 전달할 때 쓰는 요청
public record GoogleLoginRequest(@NotBlank String idToken) {
}
