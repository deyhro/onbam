package com.onbam.backend.global.response;

import lombok.Getter;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;

// 오류 응답 모양 (모든 API 공통)
// 어느 API 에서 오류가 나든, 앱에는 항상 이 3칸으로 답장이 나감
//   { "status": 403, "error": "FORBIDDEN", "message": "본인 정보만 사용할 수 있습니다." }
// - 만드는 곳 : global/exception/GlobalException (오류 접수 창구)
//               global/config/SecurityConfig (토큰이 없을 때 401)
// - 성공 응답은 감싸지 않음 (기존 API 응답 모양 그대로)
@Getter // 3칸의 getXxx() 를 자동으로 만들어 줌 → JSON 으로 바꿀 때 이 이름으로 나감
public class GlobalResponse {

    private final int status;     // HTTP 상태 번호 (예: 400, 401, 403, 404, 409, 500)
    private final String error;   // 상태 이름 (예: BAD_REQUEST, FORBIDDEN)
    private final String message; // 사람이 읽는 한국어 문구 (예: "본인 정보만 사용할 수 있습니다.")

    // HttpStatusCode : 스프링의 상태 코드 타입 (HttpStatus.FORBIDDEN 같은 값도 그대로 넣을 수 있음)
    public GlobalResponse(HttpStatusCode status, String message) {
        this.status = status.value(); // 예) FORBIDDEN → 403

        // HttpStatus.resolve : 번호 → 이름 (예: 403 → FORBIDDEN). 스프링이 모르는 번호면 null
        HttpStatus known = HttpStatus.resolve(status.value());
        this.error = (known != null) ? known.name() : String.valueOf(status.value());

        this.message = message;
    }
}