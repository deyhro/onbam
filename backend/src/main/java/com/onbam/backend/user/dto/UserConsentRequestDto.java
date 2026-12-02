package com.onbam.backend.user.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 약관 동의 저장 요청 : POST /api/users/{userId}/consents
// body { "termsAgreed": true, "privacyAgreed": true, "newsAgreed": false }
// (프론트 features/auth/api.ts 의 ConsentRequest 와 같은 모양)
//
// ※ privacyAgreed → users.privacy_agree_yn, newsAgreed → users.news_agree_yn (12/2 추가)
//   termsAgreed 는 필수 약관이라 가입하면 항상 동의 → 받기만 하고 저장하지 않음
@Getter
@NoArgsConstructor // JSON → 객체 변환에 기본 생성자가 필요합니다.
public class UserConsentRequestDto {

    private Boolean termsAgreed;   // 서비스 이용약관 (필수) - 저장 안 함

    @NotNull(message = "개인정보 동의 여부를 보내 주세요.") // 저장해야 하는 값이라 없으면 400 에러
    private Boolean privacyAgreed; // 개인정보 수집·이용 (필수) → users.privacy_agree_yn

        private Boolean newsAgreed;    // 이벤트·혜택 안내 수신 (선택) → users.news_agree_yn (안 보내면 N)
}
