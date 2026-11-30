package com.onbam.backend.global.exception;

import com.onbam.backend.global.response.GlobalResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.ObjectError;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.server.ResponseStatusException;

// 오류 접수 창구 : 어느 API 에서 오류가 나든 여기서 받아서 GlobalResponse 모양으로 바꿔 보냄
//   { "status": 403, "error": "FORBIDDEN", "message": "본인 정보만 사용할 수 있습니다." }
// - 상태 코드(400 · 403 · 404 · 409 ...)는 원래 오류와 똑같이 나감 → 프론트는 바꿀 것 없음
// - 서버 내부 기록(trace)은 앱으로 보내지 않음 (예상 못 한 오류만 서버 콘솔에 남김)
// - 토큰이 없을 때의 401 은 여기까지 오기 전에 보안 설정(SecurityConfig)이 처리함
//
// @RestControllerAdvice : 모든 Controller 에서 생긴 오류를 이 클래스가 대신 받는다는 표시
// @ExceptionHandler(X.class) : X 종류의 오류가 생기면 이 메서드가 실행됨
//   (여러 메서드에 해당하면 더 구체적인 오류 종류의 메서드가 먼저 선택됨)
// @Slf4j : 서버 콘솔에 기록을 남기는 log 변수를 자동으로 만들어 줌 (Lombok)
@Slf4j
@RestControllerAdvice
public class GlobalException {

    // 예상 못 한 오류(500)일 때 앱에 보낼 문구 (결정 ④)
    private static final String SERVER_ERROR_MESSAGE = "서버에 문제가 생겼어요. 잠시 후 다시 시도해 주세요.";

    // ① 우리가 코드에서 직접 던진 오류 (예: 403 "본인 정보만 사용할 수 있습니다.", 404 "회원을 찾을 수 없습니다.")
    //    상태와 문구를 그대로 사용 (문구가 없으면 상태별 기본 문구)
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<GlobalResponse> handleResponseStatus(ResponseStatusException e) {
        String message = (e.getReason() != null) ? e.getReason() : defaultMessage(e.getStatusCode());
        return build(e.getStatusCode(), message);
    }

    // ② Request Body 의 @Valid 검사 실패 (예: @NotBlank(message = "루틴 이름을 입력해 주세요."))
    //    DTO 에 적어 둔 문구 중 첫 번째를 사용
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<GlobalResponse> handleValidation(MethodArgumentNotValidException e) {
        String message = "요청 값이 올바르지 않습니다.";
        for (ObjectError error : e.getBindingResult().getAllErrors()) {
            if (error.getDefaultMessage() != null) {
                message = error.getDefaultMessage();
                break; // 첫 번째 문구만 사용
            }
        }
        return build(HttpStatus.BAD_REQUEST, message);
    }

    // ③ 주소 ? 뒤의 필수 값이 없음 (예: /reports/monthly 에 month 를 안 보냄)
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<GlobalResponse> handleMissingParameter(MissingServletRequestParameterException e) {
        return build(HttpStatus.BAD_REQUEST, "필수 값이 없습니다: " + e.getParameterName());
    }

    // ④ 값의 형식이 틀림 (예: date=2026-11-31, date=2026/11/20, 루틴 번호에 글자)
    //    getName() : 형식이 틀린 값의 이름 (예: date)
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<GlobalResponse> handleTypeMismatch(MethodArgumentTypeMismatchException e) {
        return build(HttpStatus.BAD_REQUEST, "값의 형식이 올바르지 않습니다: " + e.getName());
    }

    // ⑤ Request Body 가 없거나 JSON 모양이 깨짐 (예: 완료 표시에 Body 를 안 보냄)
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<GlobalResponse> handleNotReadable(HttpMessageNotReadableException e) {
        return build(HttpStatus.BAD_REQUEST, "요청 내용(Body)이 없거나 형식이 올바르지 않습니다.");
    }

    // ⑥ DB 제약에 걸림 (예: UNIQUE 중복, CHECK 위반) → 409
    //    어떤 제약인지는 서버 콘솔에만 남김 (DB 구조가 앱으로 나가지 않게)
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<GlobalResponse> handleDataIntegrity(DataIntegrityViolationException e) {
        log.warn("DB 제약 위반: {}", e.getMostSpecificCause().getMessage());
        return build(HttpStatus.CONFLICT, "이미 있는 데이터이거나 저장할 수 없는 값입니다.");
    }

    // ⑦ 그 밖의 모든 오류
    //    - 스프링이 상태를 알고 있는 오류(없는 주소 404, 안 되는 방식 405, Content-Type 415 등) → 그 상태 그대로
    //    - 정말 예상 못 한 오류 → 500 + 서버 콘솔에 전체 기록 (앱에는 안전한 문구만)
    @ExceptionHandler(Exception.class)
    public ResponseEntity<GlobalResponse> handleOthers(Exception e) {
        // ErrorResponse : 스프링이 "이 오류는 몇 번 상태"라고 정해 둔 오류들이 가진 표시
        if (e instanceof ErrorResponse errorResponse) {
            HttpStatusCode status = errorResponse.getStatusCode();
            return build(status, defaultMessage(status));
        }
        log.error("예상 못 한 서버 오류", e); // 개발자가 원인을 찾을 수 있게 콘솔에만 전체 기록
        return build(HttpStatus.INTERNAL_SERVER_ERROR, SERVER_ERROR_MESSAGE);
    }

    // 공통 : 상태 + 문구 → 응답 (상태 코드 + GlobalResponse 본문)
    private ResponseEntity<GlobalResponse> build(HttpStatusCode status, String message) {
        return ResponseEntity.status(status).body(new GlobalResponse(status, message));
    }

    // 공통 : 문구가 따로 없을 때 상태별 기본 문구
    private String defaultMessage(HttpStatusCode status) {
        return switch (status.value()) {
            case 400 -> "요청 값이 올바르지 않습니다.";
            case 401 -> "로그인이 필요합니다.";
            case 403 -> "사용할 수 있는 권한이 없습니다.";
            case 404 -> "요청한 주소나 데이터를 찾을 수 없습니다.";
            case 405 -> "지원하지 않는 요청 방식입니다.";
            case 409 -> "이미 있는 데이터입니다.";
            case 415 -> "요청 형식(Content-Type)은 application/json 이어야 합니다.";
            default -> status.is5xxServerError() ? SERVER_ERROR_MESSAGE : "요청을 처리할 수 없습니다.";
        };
    }
}