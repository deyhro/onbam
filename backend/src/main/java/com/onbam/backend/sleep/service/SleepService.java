package com.onbam.backend.sleep.service;

import com.onbam.backend.chat.entity.ChatSessionEntity;      // [12/3 추가] 대화방
import com.onbam.backend.chat.repository.ChatRepository;     // [12/3 추가] 대화방 창구
import com.onbam.backend.sleep.dto.HomeResponseDto;
import com.onbam.backend.sleep.dto.MorningCheckinRequestDto;
import com.onbam.backend.sleep.dto.MorningCheckinResponseDto;
import com.onbam.backend.sleep.dto.RestSessionEndRequestDto;
import com.onbam.backend.sleep.dto.RestSessionResponseDto;
import com.onbam.backend.sleep.dto.RestSessionStartRequestDto;
import com.onbam.backend.sleep.dto.SleepRequestDto;
import com.onbam.backend.sleep.dto.SleepResponseDto;
import com.onbam.backend.sleep.entity.MorningCheckinEntity;
import com.onbam.backend.sleep.entity.RestSessionEntity;
import com.onbam.backend.sleep.entity.SleepRecordEntity;
import com.onbam.backend.sleep.repository.MorningCheckinRepository;
import com.onbam.backend.sleep.repository.RestSessionRepository;
import com.onbam.backend.sleep.repository.SleepRepository;
import com.onbam.backend.user.entity.UserEntity;
import com.onbam.backend.user.entity.UserSettingEntity;
import com.onbam.backend.user.repository.UserRepository;
import com.onbam.backend.user.repository.UserSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;   // [12/3 추가] 설정 파일 값 읽기
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

// @Service : 실제 판단과 조립을 하는 클래스라는 표시 → 스프링이 자동으로 만들어 관리
// @RequiredArgsConstructor : 아래 final 필드들을 스프링이 자동으로 넣어 줌 (의존성 주입)
@Service
@RequiredArgsConstructor
public class SleepService {

    // 설정이 아직 없는 회원에게 보낼 기본값 (user_settings 테이블의 DEFAULT 와 같은 값)
    private static final LocalTime DEFAULT_BED_TIME = LocalTime.of(23, 0);
    private static final LocalTime DEFAULT_WAKEUP_TIME = LocalTime.of(7, 0);

    // ★ 추가: 이 시각(낮 12시) 전에 자면 "전날 밤" 기록으로 봄
    private static final LocalTime SLEEP_DATE_CUTOFF = LocalTime.NOON;

    // 테이블을 조회·저장할 창구들
    private final UserRepository userRepository;                     // users
    private final UserSettingRepository userSettingRepository;       // user_settings
    private final MorningCheckinRepository morningCheckinRepository; // morning_checkins
    private final SleepRepository sleepRepository;                   // ★ 추가: sleep_records
    private final RestSessionRepository restSessionRepository;       // ★ 추가: rest_sessions
    private final ChatRepository chatRepository;                     // [12/3 추가] chat_sessions (잠들기 전 대화 연결용)

    // [12/3 추가] 대화 자동 종료 시간(분) : 마지막 발화 후 이 시간 동안 말이 없으면 대화가 끝남
    //   잠들기 전 대화를 고를 때도 같은 시간을 씀 (ChatService 와 같은 설정값)
    //   @Value : 설정 파일의 onbam.chat.idle-minutes 값을 넣어 줌, 설정이 없으면 기본 33
    //   final 이 아니라서 위 생성자(@RequiredArgsConstructor)에는 안 들어가고, 스프링이 따로 채워 줌
    @Value("${onbam.chat.idle-minutes:33}")
    private int idleMinutes;
    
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

    // ===== ★ 추가: 취침 기록 저장 (수면 기록 만들기) =====
    // POST /api/sleep-records
    // - 기준 날짜는 서버가 계산 (정오 전이면 전날)  예) 11/24 03:00 에 자면 → 11/23 기록
    // - 같은 날짜에 기록이 이미 있어도 새로 만듦 (하루에 여러 기록 가능, 예: 낮잠 + 밤잠)
    @Transactional
    public SleepResponseDto createSleepRecord(Long loginUserId) {

        UserEntity user = userRepository.findById(loginUserId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));

        LocalDate sleepDate = sleepDateOf(LocalDateTime.now());

        SleepRecordEntity record = new SleepRecordEntity(user, sleepDate);
        sleepRepository.save(record);   // INSERT → sleepId 가 채워짐
        return new SleepResponseDto(record);
    }

    // ===== ★ 추가: 수면 기록 갱신 (잠든 시각 / 기상 시각) =====
    // PATCH /api/sleep-records/{sleepId}   body { "sleepStartedAt": ... } 또는 { "wokeAt": ... }
    @Transactional
    public SleepResponseDto updateSleepRecord(Long loginUserId, Long sleepId, SleepRequestDto request) {

        // 둘 다 안 보내면 바꿀 것이 없음 → 400
        if (request.getSleepStartedAt() == null && request.getWokeAt() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "잠든 시각이나 기상 시각을 보내 주세요.");
        }

        SleepRecordEntity record = findMySleepRecord(loginUserId, sleepId); // 없으면 404, 남의 것이면 403
        record.updateTimes(request.getSleepStartedAt(), request.getWokeAt());
        // save() 없이도 메서드가 끝날 때 변경 감지로 UPDATE 실행
        return new SleepResponseDto(record);
    }

    // ===== ★ 추가: 수면 기록 기간 조회 =====
    // GET /api/sleep-records?from=2026-11-01&to=2026-11-30
    // 로그인한 회원 본인의 기록만 조회 (토큰의 회원 번호로 찾으므로 남의 기록은 나오지 않음)
    // 같은 날짜에 기록이 여러 개면 만든 순서(기록 번호순)로 나옴
    @Transactional(readOnly = true)
    public List<SleepResponseDto> getSleepRecords(Long loginUserId, LocalDate from, LocalDate to) {

        if (from.isAfter(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "시작 날짜(from)가 끝 날짜(to)보다 늦습니다.");
        }

        return sleepRepository
                .findByUser_UserIdAndSleepDateBetweenOrderBySleepDateAscSleepIdAsc(loginUserId, from, to)
                .stream()
                .map(SleepResponseDto::new)   // Entity 하나하나를 DTO 로 바꿈
                .toList();
    }

    // ===== ★ 추가: 아침 체크인(수면 만족도) 저장·수정 =====
    // PUT /api/sleep-records/{sleepId}/morning-checkin   body { "satisfaction": 78 }
    // PUT : 처음이면 새로 만들고, 이미 있으면 고침 (수면 기록 하나에 체크인 하나)
    @Transactional
    public MorningCheckinResponseDto saveMorningCheckin(Long loginUserId, Long sleepId,
                                                        MorningCheckinRequestDto request) {

        SleepRecordEntity record = findMySleepRecord(loginUserId, sleepId); // 없으면 404, 남의 것이면 403
        byte satisfaction = request.getSatisfaction().byteValue();         // Integer(0~100) → byte (TINYINT)

        Optional<MorningCheckinEntity> saved = morningCheckinRepository.findBySleepRecord_SleepId(sleepId);

        MorningCheckinEntity checkin;
        if (saved.isPresent()) {
            // 이미 있으면 점수만 고침 (변경 감지로 UPDATE)
            checkin = saved.get();
            checkin.changeSatisfaction(satisfaction);
        } else {
            // 처음이면 새로 만듦 (INSERT)
            checkin = new MorningCheckinEntity(record, satisfaction);
            morningCheckinRepository.save(checkin);
        }
        return new MorningCheckinResponseDto(checkin);
    }

    // ===== ★ 추가: 휴식 시작 =====
    // POST /api/rest-sessions   body { "sleepId": 5, "noiseType": "S004" }
    @Transactional
    public RestSessionResponseDto startRest(Long loginUserId, RestSessionStartRequestDto request) {

        SleepRecordEntity record = findMySleepRecord(loginUserId, request.getSleepId()); // 남의 기록이면 403

        // 휴식 기록의 회원 = 수면 기록의 회원 (위에서 본인 기록인지 확인했으므로 같은 회원)
        RestSessionEntity rest = new RestSessionEntity(record.getUser(), record, request.getNoiseType());
        restSessionRepository.save(rest);   // INSERT → restId 가 채워짐

        // [12/3 추가] 잠들기 전 대화를 이 하룻밤 기록과 연결 (chat_sessions.sleep_id)
        //   텍스트 대화를 닫고(USER_END) 수면 모드를 켠 경우도 연결됨
        linkRecentChats(loginUserId, record.getSleepId(), rest.getStartedAt());
        return new RestSessionResponseDto(rest);
    }

    // ===== ★ 추가: 휴식 종료 =====
    // PATCH /api/rest-sessions/{restId}   body { "endedAt": "2026-11-24T07:00:00" }
    @Transactional
    public RestSessionResponseDto endRest(Long loginUserId, Long restId, RestSessionEndRequestDto request) {

        RestSessionEntity rest = restSessionRepository.findById(restId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "휴식 기록을 찾을 수 없습니다."));

        // 기록 주인 확인 : 휴식 기록의 회원이 로그인한 회원이 아니면 403
        if (!rest.getUser().getUserId().equals(loginUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 기록만 사용할 수 있습니다.");
        }

        rest.end(request.getEndedAt());   // 변경 감지로 UPDATE
        return new RestSessionResponseDto(rest);
    }

    // ===== ★ 추가: 공통 - 내 수면 기록 찾기 (기록 주인 확인) =====
    // 없으면 404, 다른 회원의 기록이면 403
    private SleepRecordEntity findMySleepRecord(Long loginUserId, Long sleepId) {
        SleepRecordEntity record = sleepRepository.findById(sleepId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "수면 기록을 찾을 수 없습니다."));

        if (!record.getUser().getUserId().equals(loginUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 기록만 사용할 수 있습니다.");
        }
        return record;
    }
    
    // ===== [12/3 추가] 공통 - 잠들기 전 대화를 하룻밤 기록에 연결 =====
    // 휴식(수면 모드)을 시작할 때 startRest 에서 호출
    // 잠들기 전 대화 = 수면 모드를 켠 시각 기준으로, 마지막으로 말한 지 idleMinutes(기본 33분) 안인 대화
    //   (이미 끝난 대화든 아직 진행 중인 대화든 모두 포함, 여러 개면 모두 연결)
    //   예) 23:40 에 수면 모드 → 23:07 이후에 마지막으로 말한 대화
    // 이미 다른 하룻밤 기록과 연결된 대화(sleep_id 있음)는 조회에서 빠지므로 바뀌지 않음
    // save() 없이 값만 바꾸면 startRest 가 끝날 때 변경 감지로 UPDATE 실행
    private void linkRecentChats(Long loginUserId, Long sleepId, LocalDateTime restStartedAt) {
        LocalDateTime from = restStartedAt.minusMinutes(idleMinutes); // 이 시각 이후에 말한 대화만

        List<ChatSessionEntity> chats =
                chatRepository.findByUserIdAndSleepIdIsNullAndLastUserAtGreaterThanEqual(loginUserId, from);

        for (ChatSessionEntity chat : chats) {
            chat.linkSleep(sleepId);   // chat_sessions.sleep_id = 이 하룻밤 기록 번호
        }
    }

    // ===== ★ 추가: 공통 - 수면 기준 날짜 계산 =====
    // 낮 12시 전이면 전날 날짜, 12시부터는 오늘 날짜
    //   11/23 23:40 → 11/23      11/24 03:00 → 11/23      11/24 13:00 → 11/24
    private LocalDate sleepDateOf(LocalDateTime now) {
        if (now.toLocalTime().isBefore(SLEEP_DATE_CUTOFF)) {
            return now.toLocalDate().minusDays(1);
        }
        return now.toLocalDate();
    }
}
