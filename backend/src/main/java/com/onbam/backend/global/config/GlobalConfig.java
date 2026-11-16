package com.onbam.backend.global.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

// 서버 전체에 적용되는 공통 설정
// @Configuration : 스프링 설정 클래스라는 표시
@Configuration
public class GlobalConfig implements WebMvcConfigurer {

    // CORS : 다른 주소(프론트)에서 오는 요청을 브라우저가 막지 않도록 허용하는 설정
    // 프론트(Vite 개발서버, Capacitor 앱 WebView)에서 오는 요청 허용
    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:5173", "http://localhost", "https://localhost", "capacitor://localhost")
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("*");
    }
}
