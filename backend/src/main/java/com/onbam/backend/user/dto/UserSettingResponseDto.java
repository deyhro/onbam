package com.onbam.backend.user.dto;

import com.onbam.backend.user.entity.UserSettingEntity;
import lombok.Getter;

import java.time.LocalTime;
import java.util.List;

@Getter
public class UserSettingResponseDto {

    private final Long settingId;
    private final Long userId;
    private final String nick;          // ★ users 테이블에서 user_id로 꺼내 온 닉네임
    private final String characterType;
    private final LocalTime bedTime;
    private final LocalTime wakeupTime;
    private final List<String> bedTimes;     // 요일별 취침 시각 (월~일 7칸, null = 알람 없음)
    private final List<String> wakeupTimes;  // 요일별 기상 시각 (월~일 7칸, null = 알람 없음)
    private final String noiseType;
    private final Byte noiseVolume;
    private final String bedAlarmYn;
    private final String wakeupAlarmYn;
    private final String darkModeYn;

    // Entity → DTO 변환
    // 주의: setting.getUser()는 이때 DB에서 회원을 조회함 (LAZY)
    //      그래서 이 변환은 반드시 Service(@Transactional) 안에서 해야 함
    public UserSettingResponseDto(UserSettingEntity setting) {
        this.settingId = setting.getSettingId();
        this.userId = setting.getUser().getUserId();
        this.nick = setting.getUser().getNick();
        this.characterType = setting.getCharacterType();
        this.bedTime = setting.getBedTime();
        this.wakeupTime = setting.getWakeupTime();
        this.bedTimes = setting.getBedTimes();
        this.wakeupTimes = setting.getWakeupTimes();
        this.noiseType = setting.getNoiseType();
        this.noiseVolume = setting.getNoiseVolume();
        this.bedAlarmYn = setting.getBedAlarmYn();
        this.wakeupAlarmYn = setting.getWakeupAlarmYn();
        this.darkModeYn = setting.getDarkModeYn();
    }
}

