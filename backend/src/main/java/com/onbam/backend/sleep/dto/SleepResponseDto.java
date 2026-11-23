package com.onbam.backend.sleep.dto;

import com.onbam.backend.sleep.entity.SleepRecordEntity;
import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalDateTime;

// 수면 기록 한 건 응답 (취침 저장·갱신·기간 조회에서 같이 사용)
// 프론트 features/sleep/api.ts 의 SleepRecord 타입과 같은 이름으로 맞춤
//   { "sleepId": 3, "sleepDate": "2026-11-23", "sleepStartedAt": "2026-11-23T23:40:00", "wokeAt": null }
// (프론트 타입에 있는 alarmResponse 는 11/20 DB에서 삭제한 컬럼이라 보내지 않음 → 프론트는 이 값을 쓰지 않음)
@Getter
public class SleepResponseDto {

    private final Long sleepId;                 // 하룻밤 기록 번호
    private final LocalDate sleepDate;          // 수면 기준 날짜
    private final LocalDateTime sleepStartedAt; // 잠든 시각 (아직 없으면 null)
    private final LocalDateTime wokeAt;         // 기상 확인 시각 (아직 없으면 null)

    // Entity → DTO 변환
    public SleepResponseDto(SleepRecordEntity record) {
        this.sleepId = record.getSleepId();
        this.sleepDate = record.getSleepDate();
        this.sleepStartedAt = record.getSleepStartedAt();
        this.wokeAt = record.getWokeAt();
    }
}
