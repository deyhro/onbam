package com.onbam.backend.user.controller;

import com.onbam.backend.user.dto.UserSettingRequestDto;
import com.onbam.backend.user.dto.UserSettingResponseDto;
import com.onbam.backend.user.service.UserSettingService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/users/{userId}/settings") // {userId} : 주소 안에 들어가는 회원 번호
@RequiredArgsConstructor
public class UserSettingController {

    private final UserSettingService userSettingService;

    // 설정 생성 : POST /api/users/1/settings   body { "characterType": "DANBAM" }
    @PostMapping
    public ResponseEntity<UserSettingResponseDto> create(
            @PathVariable Long userId,                       // 주소의 {userId} 값을 꺼냄
            @Valid @RequestBody UserSettingRequestDto request) {
        return ResponseEntity.status(HttpStatus.CREATED)     // 201 : 새로 만들어짐
                .body(userSettingService.create(userId, request));
    }

    // 설정 조회 : GET /api/users/1/settings
    @GetMapping
    public ResponseEntity<UserSettingResponseDto> get(@PathVariable Long userId) {
        return ResponseEntity.ok(userSettingService.get(userId));
    }

    // 설정 수정 : PATCH /api/users/1/settings   body { "darkModeYn": "Y" }
    // PATCH : 일부만 바꿀 때 쓰는 방식 (토글 하나만 바꾸는 데 딱 맞음)
    @PatchMapping
    public ResponseEntity<UserSettingResponseDto> update(
            @PathVariable Long userId,
            @Valid @RequestBody UserSettingRequestDto request) {
        return ResponseEntity.ok(userSettingService.update(userId, request));
    }
}
