package com.onbam.backend.auth.dto;

// 카카오가 알려 준 사용자 정보 중 우리가 쓰는 값만 담음
// id       : 카카오 회원번호 → users.login_key (항상 있음)
// nickname : 닉네임 동의항목을 켜지 않았으면 null
// email    : 이메일 권한이 없거나 동의하지 않았으면 null → users.email 은 NULL 허용
public record KakaoUserInfo(String id, String nickname, String email) {
}
