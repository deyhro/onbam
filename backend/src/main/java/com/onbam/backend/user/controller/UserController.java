package com.onbam.backend.user.controller;

import com.onbam.backend.user.dto.UserConsentRequestDto;
import com.onbam.backend.user.dto.UserRequestDto;
import com.onbam.backend.user.dto.UserResponseDto;
import com.onbam.backend.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/users/{userId}") // {userId} : 주소 안에 들어가는 회원 번호
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    // 닉네임 변경 : PATCH /api/users/1003   body { "nick": "새닉네임" }
    @PatchMapping
    public ResponseEntity<UserResponseDto> changeNick(
            @AuthenticationPrincipal Long loginUserId,       // 토큰에서 꺼낸 로그인한 회원 번호
            @PathVariable Long userId,                       // 주소의 {userId} 값을 꺼냄
            @Valid @RequestBody UserRequestDto request) {
        checkOwner(loginUserId, userId);                     // 본인인지 먼저 확인
        return ResponseEntity.ok(userService.changeNick(userId, request)); // 200 + 바뀐 닉네임
    }

    // 약관 동의 저장 : POST /api/users/1003/consents
    // body { "termsAgreed": true, "privacyAgreed": true, "newsAgreed": false }
    @PostMapping("/consents")
    public ResponseEntity<Void> saveConsents(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long userId,
            @Valid @RequestBody UserConsentRequestDto request) {
        checkOwner(loginUserId, userId);
        userService.saveConsents(userId, request);
        return ResponseEntity.noContent().build();           // 204 : 성공, 돌려줄 내용 없음
    }

    // 회원 탈퇴 : DELETE /api/users/1003  (회원과 모든 기록 삭제)
    @DeleteMapping
    public ResponseEntity<Void> withdraw(
            @AuthenticationPrincipal Long loginUserId,
            @PathVariable Long userId) {
        checkOwner(loginUserId, userId);
        userService.withdraw(userId);
        return ResponseEntity.noContent().build();           // 204 : 성공, 돌려줄 내용 없음
    }

    // 로그인한 회원 번호와 주소의 {userId} 가 다르면 403(남의 데이터 접근 금지)
    private void checkOwner(Long loginUserId, Long userId) {
        if (!userId.equals(loginUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 정보만 사용할 수 있습니다.");
        }
    }
}
