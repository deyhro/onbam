package com.onbam.backend.user.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 프론트가 로그인할 때 보내는 데이터: { "loginKey": "test:39928487273" }
@Getter
@NoArgsConstructor // JSON → 객체 변환에 기본 생성자가 필요합니다.
public class UserRequestDto {

    @NotBlank(message = "이메일을 입력해주세요.") // 비어 있으면 400 에러
    private String email;

    @NotBlank(message = "로그인 키를 입력해주세요.")
    private String loginKey;
}
