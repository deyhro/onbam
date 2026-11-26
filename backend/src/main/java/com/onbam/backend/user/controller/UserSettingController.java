package com.onbam.backend.user.controller;

import com.onbam.backend.user.dto.UserSettingRequestDto;
import com.onbam.backend.user.dto.UserSettingResponseDto;
import com.onbam.backend.user.service.UserSettingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/users/{userId}/settings") // {userId} : 주소 안에 들어가는 회원 번호
@RequiredArgsConstructor
public class UserSettingController {

    private final UserSettingService userSettingService;

    // 설정 생성 : POST /api/users/1/settings   body { "characterType": "DANBAM" }
    @PostMapping
    public ResponseEntity<UserSettingResponseDto> create(
            @AuthenticationPrincipal Long loginUserId,       // 토큰에서 꺼낸 로그인한 회원 번호
            @PathVariable Long userId,                       // 주소의 {userId} 값을 꺼냄
            @Valid @RequestBody UserSettingRequestDto request) {
        checkOwner(loginUserId, userId);                     // 본인 설정인지 먼저 확인
        return ResponseEntity.status(HttpStatus.CREATED)     // 201 : 새로 만들어짐
                .body(userSettingService.create(userId, request));
    }

    // 설정 조회 : GET /api/users/1/settings
    @GetMapping
    public ResponseEntity<UserSettingResponseDto> get(
            @AuthenticationPrincipal Long loginUserId,       // 토큰에서 꺼낸 로그인한 회원 번호
            @PathVariable Long userId) {
        checkOwner(loginUserId, userId);                     // 본인 설정인지 먼저 확인
        return ResponseEntity.ok(userSettingService.get(userId));
    }

    // 설정 수정 : PATCH /api/users/1/settings   body { "bedAlarmYn": "Y" }
    // PATCH : 일부만 바꿀 때 쓰는 방식 (토글 하나만 바꾸는 데 딱 맞음)
    @PatchMapping
    public ResponseEntity<UserSettingResponseDto> update(
            @AuthenticationPrincipal Long loginUserId,       // 토큰에서 꺼낸 로그인한 회원 번호
            @PathVariable Long userId,
            @Valid @RequestBody UserSettingRequestDto request) {
        checkOwner(loginUserId, userId);                     // 본인 설정인지 먼저 확인
        return ResponseEntity.ok(userSettingService.update(userId, request));
    }

    // 로그인한 회원 번호와 주소의 {userId} 가 다르면 403(남의 데이터 접근 금지)
    private void checkOwner(Long loginUserId, Long userId) {
        if (!userId.equals(loginUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 정보만 사용할 수 있습니다.");
        }
    }
}
