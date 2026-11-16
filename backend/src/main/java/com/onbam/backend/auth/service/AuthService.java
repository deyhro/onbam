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

@Service
@RequiredArgsConstructor
public class AuthService {

    private static final String TYPE_GOOGLE = "GOOGLE";

    private final GoogleTokenVerifier googleTokenVerifier;
    private final UserRepository userRepository;
    private final JwtProvider jwtProvider;

    // 구글 ID 토큰 → 회원 조회(없으면 가입) → 우리 JWT 발급
    @Transactional
    public AuthResponse loginWithGoogle(String idToken) {
        GoogleIdToken.Payload payload = googleTokenVerifier.verify(idToken);

        String email = payload.getEmail();
        if (email == null || !Boolean.TRUE.equals(payload.getEmailVerified())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "이메일이 확인되지 않은 구글 계정입니다.");
        }

        String loginKey = payload.getSubject(); // 구글 계정 고유번호(sub)

        UserEntity existing = userRepository.findByUserTypeAndLoginKey(TYPE_GOOGLE, loginKey).orElse(null);
        boolean isNewUser = existing == null;
        UserEntity user = isNewUser
                ? userRepository.save(UserEntity.createSocialUser(email, defaultNick(payload), loginKey, TYPE_GOOGLE))
                : existing;

        return new AuthResponse(jwtProvider.createToken(user.getUserId()), isNewUser, user.getUserId(), user.getNick());
    }

    // 닉네임은 이후 온보딩(닉네임 화면)에서 바뀌므로 임시값
    private String defaultNick(GoogleIdToken.Payload payload) {
        Object name = payload.get("name");
        String nick = name == null ? "온밤" : name.toString();
        return nick.length() > 50 ? nick.substring(0, 50) : nick;
    }
}
