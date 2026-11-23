package com.onbam.backend.user.dto;

import com.onbam.backend.user.entity.UserEntity;
import lombok.Getter;

// 회원 정보 응답 : 닉네임 변경 후 바뀐 결과를 돌려줌   { "userId": 1003, "nick": "새닉네임" }
// Entity를 그대로 보내지 않고 필요한 값만 골라서 보냄 (login_key 같은 내부 정보는 숨김)
@Getter
public class UserResponseDto {

    private final Long userId; // 회원 번호
    private final String nick; // 닉네임

    // Entity → 응답 DTO 로 옮겨 담기
    public UserResponseDto(UserEntity user) {
        this.userId = user.getUserId();
        this.nick = user.getNick();
    }
}
