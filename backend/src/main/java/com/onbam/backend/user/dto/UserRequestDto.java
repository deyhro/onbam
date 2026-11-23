package com.onbam.backend.user.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 닉네임 변경 요청 : PATCH /api/users/{userId}   body { "nick": "새닉네임" }
// (프론트 features/settings/api.ts 의 syncNickname 이 이 모양으로 보냄)
@Getter
@NoArgsConstructor // JSON → 객체 변환에 기본 생성자가 필요합니다.
public class UserRequestDto {

    // users.nick : VARCHAR(50), NOT NULL → 비어 있으면 안 되고 50자까지
    @NotBlank(message = "닉네임을 입력해 주세요.")          // null, "", "   " 이면 400 에러
    @Size(max = 50, message = "닉네임은 50자 이하입니다.")  // 50자를 넘으면 400 에러
    private String nick;
}
