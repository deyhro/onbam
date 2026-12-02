package com.onbam.backend.auth.service;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// 소셜 로그인 고유번호(users.login_key)를 DB 에 그대로 두지 않고 "해시값"으로 바꿔 주는 클래스
//   - 구글 sub / 카카오 회원번호 → HMAC-SHA256 → 64글자 (예: "a3f9c1...")
//   - 해시 : 같은 값을 넣으면 항상 같은 결과 → 로그인할 때 이 값으로 회원을 "찾을" 수 있음
//            결과만 보고 원래 번호를 되돌려 알아낼 수는 없음 (login_key 는 다시 꺼내 쓰는 곳이 없어서 되돌릴 필요 없음)
//   - HMAC : 비밀키를 섞은 해시 → 비밀키를 모르면 번호를 넣어 맞춰 보는 것도 불가능
//   - 비밀키는 application-local.properties(또는 환경변수 LOGIN_KEY_SECRET)에만 두고 깃에 올리지 않음
//     ※ 팀원 모두 같은 비밀키를 써야 함 (키가 다르면 같은 사람도 다른 해시가 나와 회원을 못 찾음)
// @Component : 스프링이 이 클래스를 한 번 만들어 두고, 필요한 곳(AuthService)에 넣어 줌
@Component
public class LoginKeyHasher {

    private static final String ALGORITHM = "HmacSHA256";

    // 해시에 섞을 비밀키
    private final SecretKeySpec key;

    // @Value : application.properties 의 onbam.crypto.login-key-secret 값을 꺼내서 넣어 줌
    public LoginKeyHasher(@Value("${onbam.crypto.login-key-secret}") String secret) {
        // JwtProvider 와 같은 규칙 : 비밀키가 없거나 32자보다 짧으면 서버가 켜지지 않게 막음
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("onbam.crypto.login-key-secret 은 32자 이상이어야 합니다. (환경변수 LOGIN_KEY_SECRET)");
        }
        this.key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), ALGORITHM);
    }

    // 고유번호 → 해시값(64글자, 0~9 a~f) (AuthService 가 로그인 · 가입 때 호출)
    public String hash(String loginKey) {
        try {
            // Mac : 자바에 기본으로 들어 있는 HMAC 계산기 (여러 요청이 동시에 써도 안전하도록 매번 새로 만듦)
            Mac mac = Mac.getInstance(ALGORITHM);
            mac.init(key);
            byte[] result = mac.doFinal(loginKey.getBytes(StandardCharsets.UTF_8));
            // 결과(32바이트)를 DB 에 저장할 수 있는 글자(16진수 64글자)로 바꿈
            return HexFormat.of().formatHex(result);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("로그인 고유번호 해시에 실패했습니다.", e);
        }
    }
}
