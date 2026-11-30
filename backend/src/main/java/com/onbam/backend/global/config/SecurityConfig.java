package com.onbam.backend.global.config;

import com.onbam.backend.auth.jwt.JwtAuthFilter;
import com.onbam.backend.auth.jwt.JwtProvider;
import com.onbam.backend.global.response.GlobalResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import tools.jackson.databind.json.JsonMapper;

// 어떤 주소는 누구나, 어떤 주소는 로그인(JWT)한 사람만 쓸 수 있는지 정하는 보안 설정
// @Configuration : 스프링 설정 클래스라는 표시
// @RequiredArgsConstructor : final 필드(jwtProvider, jsonMapper)를 받는 생성자를 자동으로 만들어 줌
@Configuration
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtProvider jwtProvider;
    private final JsonMapper jsonMapper; // [11/30 추가] 401 오류 답장을 JSON 글자로 바꿀 때 사용 (스프링이 미리 만들어 둔 것)

    // @Bean : 이 메서드가 만든 보안 규칙을 스프링이 가져다 사용
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                // CSRF : 쿠키 로그인용 보호 기능. 우리는 쿠키 대신 헤더에 토큰을 실어 보내므로 끔
                .csrf(csrf -> csrf.disable())
                // CORS : 기존 GlobalConfig 의 허용 주소 설정을 그대로 사용
                .cors(Customizer.withDefaults())
                // 스프링 기본 로그인 화면·팝업 로그인은 안 쓰므로 끔 (로그인은 구글/카카오 API로 함)
                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable())
                // 서버가 로그인 상태를 기억하지 않음 → 매 요청마다 토큰으로만 확인
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // 주소별 출입 규칙
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll() // 브라우저 사전 확인 요청은 통과
                        .requestMatchers("/api/auth/**").permitAll()            // 구글·카카오 로그인은 토큰 없이 가능
                        .requestMatchers("/error").permitAll()                  // 오류 응답이 401로 덮이지 않게 통과
                        .anyRequest().authenticated())                          // 나머지는 전부 토큰 필요
                // 토큰이 없거나 잘못됐을 때 401(로그인 필요) 로 응답 (설정 안 하면 403 이 나감)
                // [11/30 변경] 상태 코드만 보내던 것을 → 다른 오류와 같은 모양(GlobalResponse)으로 보냄
                //   { "status": 401, "error": "UNAUTHORIZED", "message": "로그인이 필요합니다." }
                //   (이 401 은 Controller 에 오기 전에 나서 GlobalException 이 못 받으므로 여기서 직접 씀)
                .exceptionHandling(ex -> ex.authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(HttpStatus.UNAUTHORIZED.value());   // 상태 코드 401
                    response.setCharacterEncoding("UTF-8");                 // 한글 문구가 깨지지 않게
                    response.setContentType("application/json");            // 본문이 JSON 이라고 알림
                    response.getWriter().write(jsonMapper.writeValueAsString(
                            new GlobalResponse(HttpStatus.UNAUTHORIZED, "로그인이 필요합니다.")));
                }))
                // 우리가 만든 JWT 검사 필터를 스프링 기본 로그인 필터보다 먼저 실행
                .addFilterBefore(new JwtAuthFilter(jwtProvider), UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}