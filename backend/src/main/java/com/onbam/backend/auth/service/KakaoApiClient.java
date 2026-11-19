package com.onbam.backend.auth.service;

import com.onbam.backend.auth.dto.KakaoUserInfo;
import java.util.Map;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

// 카카오 액세스 토큰 확인: 카카오 서버(사용자 정보 API)에 토큰을 보내 진짜인지 확인하고 사용자 정보를 받음
// 토큰이 가짜/만료면 카카오가 오류로 응답하므로, 그때는 401 오류를 돌려줌
// @Component : 스프링이 알아서 만들어 두고 AuthService에 넣어 줌
@Component
public class KakaoApiClient {

    // 카카오 사용자 정보 조회 주소
    private static final String USER_ME_URL = "https://kapi.kakao.com/v2/user/me";

    // 카카오 서버에 요청을 보내는 도구
    private final RestClient restClient = RestClient.create();

    // 토큰이 진짜면 사용자 정보(회원번호, 닉네임, 이메일)를 돌려주고, 아니면 401 오류
    public KakaoUserInfo getUserInfo(String accessToken) {
        Map<String, Object> body;
        try {
            body = restClient.get()
                    .uri(USER_ME_URL)
                    .header("Authorization", "Bearer " + accessToken) // 카카오가 요구하는 토큰 전달 방식
                    .retrieve()
                    .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "카카오 토큰 검증에 실패했습니다.");
        }

        // 회원번호(id)가 없으면 정상 응답이 아니므로 거절
        if (body == null || body.get("id") == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "유효하지 않은 카카오 토큰입니다.");
        }

        String id = String.valueOf(body.get("id"));
        String nickname = null;
        String email = null;

        // kakao_account 안에 이메일과 프로필(닉네임)이 들어 있음 (동의/권한이 없으면 항목 자체가 빠짐)
        if (body.get("kakao_account") instanceof Map<?, ?> account) {
            if (account.get("email") != null) {
                email = account.get("email").toString();
            }
            if (account.get("profile") instanceof Map<?, ?> profile && profile.get("nickname") != null) {
                nickname = profile.get("nickname").toString();
            }
        }

        // 닉네임이 kakao_account 에 없으면 properties 쪽도 확인
        if (nickname == null && body.get("properties") instanceof Map<?, ?> properties
                && properties.get("nickname") != null) {
            nickname = properties.get("nickname").toString();
        }

        return new KakaoUserInfo(id, nickname, email);
    }
}
