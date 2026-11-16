package com.onbam.backend.auth.service;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.onbam.backend.auth.dto.AuthResponse;
import com.onbam.backend.auth.jwt.JwtProvider;
import com.onbam.backend.user.entity.UserEntity;
import com.onbam.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

// 로그인의 핵심 처리: 구글 토큰 검증 → 회원 조회(없으면 가입) → 우리 JWT 발급
// @Service : 비즈니스 로직을 담당하는 클래스라는 표시
// @RequiredArgsConstructor : final 필드를 받는 생성자를 자동으로 만들어 스프링이 알아서 넣어 줌
@Service
@RequiredArgsConstructor
public class AuthService {

    // users.user_type 에 저장할 가입 유형 값
    private static final String TYPE_GOOGLE = "GOOGLE";

    private final GoogleTokenVerifier googleTokenVerifier;
    private final UserRepository userRepository;
    private final JwtProvider jwtProvider;

    // @Transactional : 회원 저장 중 오류가 나면 DB 변경을 되돌림
    @Transactional
    public AuthResponse loginWithGoogle(String idToken) {
        // 1) 구글에 확인한 토큰 안의 정보 꺼내기
        GoogleIdToken.Payload payload = googleTokenVerifier.verify(idToken);

        String email = payload.getEmail();
        if (email == null || !Boolean.TRUE.equals(payload.getEmailVerified())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "이메일이 확인되지 않은 구글 계정입니다.");
        }

        String loginKey = payload.getSubject(); // 구글 계정 고유번호(sub) → users.login_key

        // 2) 이미 가입한 회원인지 조회 (가입 유형 + 고유번호 조합이 UNIQUE)
        UserEntity existing = userRepository.findByUserTypeAndLoginKey(TYPE_GOOGLE, loginKey).orElse(null);
        boolean isNewUser = existing == null;

        // 3) 처음이면 가입(저장), 아니면 기존 회원 사용
        UserEntity user = isNewUser
                ? userRepository.save(UserEntity.createSocialUser(email, defaultNick(payload), loginKey, TYPE_GOOGLE))
                : existing;

        // 4) 우리 서비스용 JWT 를 만들어 돌려줌
        return new AuthResponse(jwtProvider.createToken(user.getUserId()), isNewUser, user.getUserId(), user.getNick());
    }

    // 닉네임은 이후 온보딩(닉네임 화면)에서 바뀌므로 임시값 (users.nick 은 최대 50자)
    private String defaultNick(GoogleIdToken.Payload payload) {
        Object name = payload.get("name");
        String nick = name == null ? "온밤" : name.toString();
        return nick.length() > 50 ? nick.substring(0, 50) : nick;
    }
}
