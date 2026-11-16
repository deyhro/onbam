package com.onbam.backend.auth.service;

import com.google.api.client.googleapis.auth.oauth2.GoogleIdToken;
import com.google.api.client.googleapis.auth.oauth2.GoogleIdTokenVerifier;
import com.google.api.client.http.javanet.NetHttpTransport;
import com.google.api.client.json.gson.GsonFactory;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

// 구글 ID 토큰 검증: 서명, 만료, audience(우리 웹 클라이언트 ID)를 확인
// @Component : 스프링이 알아서 만들어 두고 AuthService에 넣어 줌
@Component
public class GoogleTokenVerifier {

    // 구글이 만든 진짜 토큰인지 확인해 주는 도구
    private final GoogleIdTokenVerifier verifier;

    // @Value : application.properties(또는 환경변수)의 google.client-id 값을 넣어 줌
    public GoogleTokenVerifier(@Value("${google.client-id}") String clientId) {
        this.verifier = new GoogleIdTokenVerifier.Builder(new NetHttpTransport(), new GsonFactory())
                .setAudience(List.of(clientId)) // 우리 앱을 위해 발급된 토큰만 허용
                .build();
    }

    // 토큰이 진짜면 안의 정보(이메일, 고유번호 등)를 돌려주고, 아니면 401 오류
    public GoogleIdToken.Payload verify(String idToken) {
        try {
            GoogleIdToken token = verifier.verify(idToken);
            if (token == null) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "유효하지 않은 구글 토큰입니다.");
            }
            return token.getPayload();
        } catch (ResponseStatusException e) {
            throw e;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "구글 토큰 검증에 실패했습니다.");
        }
    }
}
