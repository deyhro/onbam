package com.onbam.backend.sleep.dto;

import com.onbam.backend.sleep.entity.RestSessionEntity;
import lombok.Getter;

import java.time.LocalDateTime;

// 휴식 기록 한 건 응답 (시작·종료에서 같이 사용)
// 프론트 features/sleep/api.ts 의 RestSession 타입 { restId, sleepId } 를 포함
//   { "restId": 2, "sleepId": 5, "noiseType": "S004", "startedAt": "...", "endedAt": null }
@Getter
public class RestSessionResponseDto {

    private final Long restId;              // 휴식 기록 번호
    private final Long sleepId;             // 하룻밤 기록 번호
    private final String noiseType;         // 수면 사운드 (끄기면 null)
    private final LocalDateTime startedAt;  // 휴식 시작 시각
    private final LocalDateTime endedAt;    // 휴식 종료 시각 (휴식 중이면 null)

    // Entity → DTO 변환
    public RestSessionResponseDto(RestSessionEntity rest) {
        this.restId = rest.getRestId();
        this.sleepId = rest.getSleepRecord().getSleepId();
        this.noiseType = rest.getNoiseType();
        this.startedAt = rest.getStartedAt();
        this.endedAt = rest.getEndedAt();
    }
}
