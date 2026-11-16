package com.onbam.backend.auth.jwt;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// 우리 서비스의 액세스 토큰(JWT) 발급/검증
// @Component : 스프링이 이 클래스를 알아서 만들어 두고, 필요한 곳(AuthService)에 넣어 줌
@Component
public class JwtProvider {

    // 토큰에 도장(서명)을 찍을 때 쓰는 비밀키
    private final SecretKey key;
    // 토큰 유효 시간 (밀리초)
    private final long expirationMs;

    // @Value : application.properties(또는 환경변수)의 값을 꺼내서 넣어 줌
    public JwtProvider(
            @Value("${jwt.secret}") String secret,
            @Value("${jwt.expiration-ms}") long expirationMs) {
        // HS256 은 32바이트 이상의 비밀키가 필요
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("jwt.secret 은 32자 이상이어야 합니다. (환경변수 JWT_SECRET)");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs = expirationMs;
    }

    // 회원 번호(userId)를 담은 토큰을 만들어 돌려줌 (로그인 성공 시 AuthService가 호출)
    public String createToken(Long userId) {
        Date now = new Date();
        return Jwts.builder()
                .subject(String.valueOf(userId))                       // 토큰 주인 = 회원 번호
                .issuedAt(now)                                         // 발급 시각
                .expiration(new Date(now.getTime() + expirationMs))    // 만료 시각
                .signWith(key)                                         // 비밀키로 서명
                .compact();
    }

    // 토큰이 유효하면 userId 를 돌려주고, 아니면 예외(JwtException)를 던짐
    // ※ 지금은 사용하는 곳이 없음. 나중에 JWT 검증 필터에서 사용할 예정
    public Long parseUserId(String token) {
        Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(token).getPayload();
        return Long.valueOf(claims.getSubject());
    }
}
