package com.onbam.backend.sleep.service;

import com.onbam.backend.sleep.dto.HomeResponseDto;
import com.onbam.backend.sleep.entity.MorningCheckinEntity;
import com.onbam.backend.sleep.repository.MorningCheckinRepository;
import com.onbam.backend.user.entity.UserEntity;
import com.onbam.backend.user.entity.UserSettingEntity;
import com.onbam.backend.user.repository.UserRepository;
import com.onbam.backend.user.repository.UserSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;

// @Service : 실제 판단과 조립을 하는 클래스라는 표시 → 스프링이 자동으로 만들어 관리
// @RequiredArgsConstructor : 아래 final 필드 3개를 스프링이 자동으로 넣어 줌 (의존성 주입)
@Service
@RequiredArgsConstructor
public class SleepService {

    // 설정이 아직 없는 회원에게 보낼 기본값 (user_settings 테이블의 DEFAULT 와 같은 값)
    private static final LocalTime DEFAULT_BED_TIME = LocalTime.of(23, 0);
    private static final LocalTime DEFAULT_WAKEUP_TIME = LocalTime.of(7, 0);

    // 3개 테이블을 조회할 창구들
    private final UserRepository userRepository;                     // users
    private final UserSettingRepository userSettingRepository;       // user_settings (지난번에 만든 것)
    private final MorningCheckinRepository morningCheckinRepository; // morning_checkins (이번에 만든 것)

    // ===== 메인 화면 데이터 조회 =====
    // @Transactional(readOnly = true) : 조회만 하는 작업이라는 표시
    //   ★ 꼭 필요한 이유: user, sleepRecord 연결이 LAZY(필요할 때 조회)라서
    //     이 메서드 안에서 DB 연결이 열려 있어야 user.getNick() 같은 값을 꺼낼 수 있음
    @Transactional(readOnly = true)
    public HomeResponseDto getHome(Long userId) {

        // 1) 회원 조회 → 닉네임
        //    없는 회원이면 404 에러를 던지고 여기서 멈춤
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));

        // 2) 개인 설정 조회 → 취침/기상 시각
        //    설정이 있으면 그 값, 없으면 기본값(23:00 / 07:00)
        //    .map(UserSettingEntity::getBedTime) : 상자 안에 설정이 있으면 getBedTime() 값을 꺼냄
        //    .orElse(...) : 상자가 비어 있으면 괄호 안의 기본값 사용
        Optional<UserSettingEntity> setting = userSettingRepository.findByUser_UserId(userId);
        LocalTime bedTime = setting.map(UserSettingEntity::getBedTime).orElse(DEFAULT_BED_TIME);
        LocalTime wakeupTime = setting.map(UserSettingEntity::getWakeupTime).orElse(DEFAULT_WAKEUP_TIME);

        // 3) 가장 최근 아침 체크인 조회 → 만족도 점수와 날짜
        //    기록이 없으면 둘 다 null (프론트가 "아직 기록 없음"으로 처리)
        Optional<MorningCheckinEntity> checkin =
                morningCheckinRepository.findFirstBySleepRecord_User_UserIdOrderByCheckedAtDesc(userId);

        // (int) : DB의 TINYINT 는 자바에서 byte 로 받음 → JSON에 숫자로 보내려고 int 로 변환
        Integer satisfaction = checkin.map(c -> (int) c.getSatisfaction()).orElse(null);
        // checked_at(날짜+시각) 에서 날짜 부분만 꺼냄  예) 2026-11-18 07:05:00 → 2026-11-18
        LocalDate satisfactionDate = checkin.map(c -> c.getCheckedAt().toLocalDate()).orElse(null);

        // 4) 모은 값을 상자(DTO)에 담아 돌려줌
        return new HomeResponseDto(user.getUserId(), user.getNick(),
                satisfaction, satisfactionDate, bedTime, wakeupTime);
    }
}
