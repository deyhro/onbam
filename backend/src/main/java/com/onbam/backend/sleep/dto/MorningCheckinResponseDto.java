package com.onbam.backend.sleep.dto;

import com.onbam.backend.sleep.entity.MorningCheckinEntity;
import lombok.Getter;

import java.time.LocalDateTime;

// 아침 체크인 저장 응답
//   { "checkinId": 3, "sleepId": 5, "satisfaction": 78, "checkedAt": "2026-11-24T07:05:00" }
@Getter
public class MorningCheckinResponseDto {

    private final Long checkinId;           // 체크 번호
    private final Long sleepId;             // 하룻밤 기록 번호
    private final Integer satisfaction;     // 수면 만족도 0~100
    private final LocalDateTime checkedAt;  // 체크 시각

    // Entity → DTO 변환
    // (int) : DB의 TINYINT 는 자바에서 byte 로 받음 → JSON에 숫자로 보내려고 int 로 변환 (HomeResponseDto 와 같은 방식)
    public MorningCheckinResponseDto(MorningCheckinEntity checkin) {
        this.checkinId = checkin.getCheckinId();
        this.sleepId = checkin.getSleepRecord().getSleepId();
        this.satisfaction = (int) checkin.getSatisfaction();
        this.checkedAt = checkin.getCheckedAt();
    }
}
