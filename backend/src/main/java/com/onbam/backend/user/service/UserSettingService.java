package com.onbam.backend.user.service;

import com.onbam.backend.user.dto.UserSettingRequestDto;
import com.onbam.backend.user.dto.UserSettingResponseDto;
import com.onbam.backend.user.entity.UserEntity;
import com.onbam.backend.user.entity.UserSettingEntity;
import com.onbam.backend.user.repository.UserRepository;
import com.onbam.backend.user.repository.UserSettingRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor // final 필드를 자동으로 주입받는 생성자 생성
public class UserSettingService {

    private final UserRepository userRepository;
    private final UserSettingRepository userSettingRepository;

    // ===== 1. 설정 처음 만들기 =====
    // 밤토리 선택 화면에서 캐릭터를 고르면 호출
    // 캐릭터만 받고 나머지는 기본값(23:00, 07:00, S004, 50, N, N, N)

    @Transactional
    public UserSettingResponseDto create(Long userId, UserSettingRequestDto request) {

        // 캐릭터는 기본값이 없어서 생성할 때 꼭 필요함 → 없으면 400
        if (request.getCharacterType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "캐릭터를 선택해 주세요.");
        }

        // 회원이 실제로 있는지 확인 → 없으면 404
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));

        // 이미 설정이 있으면 중복 생성 금지 (회원 1:1) → 409
        if (userSettingRepository.existsByUser_UserId(userId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 설정이 있습니다.");
        }

        // 저장 (INSERT)
        UserSettingEntity setting = new UserSettingEntity(user, request.getCharacterType());
        userSettingRepository.save(setting);

        return new UserSettingResponseDto(setting);
    }

    // ===== 2. 설정 조회 =====
    @Transactional(readOnly = true) // 조회만 하므로 읽기 전용
    public UserSettingResponseDto get(Long userId) {
        return new UserSettingResponseDto(findSetting(userId));
    }

    // ===== 3. 설정 수정 (토글, 시간, 소음 등) =====
    @Transactional
    public UserSettingResponseDto update(Long userId, UserSettingRequestDto request) {

        UserSettingEntity setting = findSetting(userId);

        // 요일별 시각 규칙 검사 (어기면 400)
        validateDayTimes(request.getBedTimes(), request.getWakeupTimes());

        // 들어온 값만 바꿈
        setting.update(
                request.getCharacterType(),
                request.getBedTime(),
                request.getWakeupTime(),
                request.getNoiseType(),
                request.getNoiseVolume(),
                request.getBedAlarmYn(),
                request.getWakeupAlarmYn(),
                request.getDarkModeYn(),
                request.getBedTimes(),
                request.getWakeupTimes()
        );

        // ★ save()를 따로 안 불러도 됨!
        //   @Transactional 안에서 Entity 값을 바꾸면,
        //   메서드가 끝날 때 JPA가 바뀐 부분을 알아채고 UPDATE SQL을 자동 실행함
        //   (이걸 "변경 감지(Dirty Checking)"라고 함)
        return new UserSettingResponseDto(setting);
    }

    // 요일별 시각(bedTimes, wakeupTimes) 규칙 검사
    // 7칸인지, "HH:MM" 형식인지는 RequestDto의 @Size, @Pattern이 이미 검사함
    // 여기서는 "두 목록을 함께 봐야 알 수 있는 규칙"만 검사
    private void validateDayTimes(List<String> bedTimes, List<String> wakeupTimes) {

        // 둘 다 안 보냄 → 요일 설정은 바꾸지 않는 요청 (예: 다크모드만 변경) → 통과
        if (bedTimes == null && wakeupTimes == null) {
            return;
        }

        // 하나만 보냄 → 취침·기상은 같은 요일에 적용되므로 함께 보내야 함 → 400
        if (bedTimes == null || wakeupTimes == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "요일별 취침 시각과 기상 시각은 함께 보내 주세요.");
        }

        boolean hasAlarmDay = false; // 알람이 울리는 요일이 하루라도 있는지

        for (int i = 0; i < 7; i++) {
            boolean bedOff = (bedTimes.get(i) == null);
            boolean wakeOff = (wakeupTimes.get(i) == null);

            // 같은 요일인데 한쪽만 null → 400
            if (bedOff != wakeOff) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "취침과 기상의 알람 요일이 같아야 합니다.");
            }
            if (!bedOff) {
                hasAlarmDay = true;
            }
        }

        // 7칸 모두 null → 최소 하루는 선택해야 함 → 400
        if (!hasAlarmDay) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "알람 요일을 최소 하루는 선택해 주세요.");
        }
    }

    // 공통: 회원 번호로 설정 찾기, 없으면 404
    private UserSettingEntity findSetting(Long userId) {
        return userSettingRepository.findByUser_UserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "설정을 찾을 수 없습니다."));
    }
}

