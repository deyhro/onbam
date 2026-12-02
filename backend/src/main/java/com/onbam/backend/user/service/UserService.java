package com.onbam.backend.user.service;

import com.onbam.backend.user.dto.UserConsentRequestDto;
import com.onbam.backend.user.dto.UserRequestDto;
import com.onbam.backend.user.dto.UserResponseDto;
import com.onbam.backend.user.entity.UserEntity;
import com.onbam.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor // final 필드를 자동으로 주입받는 생성자 생성
public class UserService {

    private final UserRepository userRepository;

    // ===== 1. 닉네임 변경 =====
    // 닉네임 화면(가입 중) / 설정 화면에서 닉네임을 바꾸면 호출
    @Transactional
    public UserResponseDto changeNick(Long userId, UserRequestDto request) {
        UserEntity user = findUser(userId);

        // 앞뒤 공백은 빼고 저장 (" 밤토리 " → "밤토리")
        user.changeNick(request.getNick().trim());

        // save()를 따로 안 불러도 됨 → 변경 감지(Dirty Checking)로 UPDATE 자동 실행
        return new UserResponseDto(user);
    }

    // ===== 2. 약관 동의 저장 =====
    // 동의 화면에서 '다음'을 누르면 호출 → 개인정보 동의 · 이벤트 안내 동의를 Y/N 으로 저장
    @Transactional
    public void saveConsents(Long userId, UserConsentRequestDto request) {
        UserEntity user = findUser(userId);

        // true → "Y", false → "N"  (DB 컬럼이 CHAR(1) Y/N 형식)
        user.changePrivacyAgree(request.getPrivacyAgreed() ? "Y" : "N");

        // [12/2 추가] 이벤트·혜택 안내 동의 (선택) : true → "Y", false 또는 안 보냄(null) → "N"
        //   Boolean.TRUE.equals(값) : 값이 true 일 때만 true (null 이어도 오류 없이 false)
        //   ※ request.getNewsAgreed() ? ... 로 쓰면 null 일 때 서버 오류(500)가 남
        //      (newsAgreed 는 선택 항목이라 @NotNull 검사가 없음)
        user.changeNewsAgree(Boolean.TRUE.equals(request.getNewsAgreed()) ? "Y" : "N");
    }
    
    // ===== 3. 회원 탈퇴 (회원 행 삭제) =====
    // users 행을 지우면 DB의 ON DELETE CASCADE 규칙으로
    // 설정, 수면 기록, 대화, 감정 분석, 루틴 등 이 회원의 기록이 모두 같이 지워짐
    @Transactional
    public void withdraw(Long userId) {
        UserEntity user = findUser(userId);
        userRepository.delete(user); // DELETE FROM users WHERE user_id = ?
    }

    // 공통: 회원 번호로 회원 찾기, 없으면 404
    private UserEntity findUser(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));
    }
}