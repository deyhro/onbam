package com.onbam.backend.auth.dto;

import jakarta.validation.constraints.NotBlank;

// 앱이 카카오 로그인으로 받은 액세스 토큰을 백엔드에 전달할 때 쓰는 요청 데이터
// record : 값을 담기만 하는 클래스를 짧게 만드는 자바 문법 (Getter, 생성자가 자동 생성됨)
// @NotBlank : 비어 있거나 공백뿐이면 400 오류로 막음 (Controller의 @Valid와 함께 동작)
public record KakaoLoginRequest(@NotBlank String accessToken) {
}
