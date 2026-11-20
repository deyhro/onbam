package com.onbam.backend.auth.jwt;

import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

// 모든 요청이 컨트롤러에 도착하기 전에 JWT(손목밴드)를 검사하는 필터
// OncePerRequestFilter : 한 요청에 딱 한 번만 실행되도록 스프링이 보장해 주는 필터
// ※ @Component 를 붙이지 않음 : 붙이면 스프링이 필터를 한 번 더 등록해서 두 번 돌 수 있기 때문
//   대신 SecurityConfig 에서 직접 만들어 보안 검사 순서에 끼워 넣음
// @RequiredArgsConstructor : final 필드(jwtProvider)를 받는 생성자를 자동으로 만들어 줌
@RequiredArgsConstructor
public class JwtAuthFilter extends OncePerRequestFilter {

    // 프론트가 보내는 헤더 모양 : "Authorization: Bearer 토큰값"
    private static final String BEARER = "Bearer ";

    // 토큰 검증 도구 (이미 만들어 둔 JwtProvider.parseUserId 를 사용)
    private final JwtProvider jwtProvider;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        // 1) 요청 헤더에서 Authorization 값 꺼내기
        String header = request.getHeader("Authorization");

        // 2) "Bearer " 로 시작할 때만 검사 (없으면 그냥 통과 → 뒤에서 SecurityConfig 가 401 로 막음)
        if (header != null && header.startsWith(BEARER)) {
            String token = header.substring(BEARER.length());
            try {
                // 3) 도장(서명)·만료 확인 후 회원 번호 꺼내기
                Long userId = jwtProvider.parseUserId(token);

                // 4) "이 요청의 주인은 userId 번 회원" 이라고 스프링 시큐리티에 등록
                //    (비밀번호 자리 null, 권한 목록은 아직 없어서 빈 목록)
                UsernamePasswordAuthenticationToken authentication =
                        new UsernamePasswordAuthenticationToken(userId, null, List.of());
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (JwtException | IllegalArgumentException e) {
                // 가짜·만료·잘못된 토큰 → 등록하지 않음 (결과적으로 401)
                SecurityContextHolder.clearContext();
            }
        }

        // 5) 다음 단계(다음 필터 → 컨트롤러)로 요청을 넘김
        filterChain.doFilter(request, response);
    }
}
