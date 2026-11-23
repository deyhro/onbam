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

        // 들어온 값만 바꿈
        setting.update(
                request.getCharacterType(),
                request.getBedTime(),
                request.getWakeupTime(),
                request.getNoiseType(),
                request.getNoiseVolume(),
                request.getBedAlarmYn(),
                request.getWakeupAlarmYn(),
                request.getDarkModeYn()
        );

        // ★ save()를 따로 안 불러도 됨!
        //   @Transactional 안에서 Entity 값을 바꾸면,
        //   메서드가 끝날 때 JPA가 바뀐 부분을 알아채고 UPDATE SQL을 자동 실행함
        //   (이걸 "변경 감지(Dirty Checking)"라고 함)
        return new UserSettingResponseDto(setting);
    }

    // 공통: 회원 번호로 설정 찾기, 없으면 404
    private UserSettingEntity findSetting(Long userId) {
        return userSettingRepository.findByUser_UserId(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "설정을 찾을 수 없습니다."));
    }
}

