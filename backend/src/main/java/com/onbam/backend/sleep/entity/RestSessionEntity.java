package com.onbam.backend.sleep.entity;

import com.onbam.backend.user.entity.UserEntity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;          // ★ 이 줄 추가 (import 줄 바로 아래)


@Entity
@Table(name = "rest_sessions")
@Getter                        // ★ 이 줄 추가 (public class 바로 위)
public class RestSessionEntity {

    // 휴식 기록 번호 (PK)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "rest_id")
    private Long restId;

    // 회원 번호 (FK)
    // users 테이블의 user_id와 연결
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    // 하룻밤 기록 번호 (FK)
    // sleep_records 테이블의 sleep_id와 연결
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sleep_id", nullable = false)
    private SleepRecordEntity sleepRecord;

    
    // 수면 사운드 종류 (S001 ~ S006)
    // 소리를 "끄기"로 두고 잠들면 NULL → DB가 NULL 허용이라 nullable = false 를 뺌
    @Column(name = "noise_type", length = 20)
    private String noiseType;


    // 휴식 시작 시각
    // MySQL 기본값은 CURRENT_TIMESTAMP
    @Column(name = "started_at", nullable = false)
    private LocalDateTime startedAt;

    // 휴식 종료 시각
    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    // 기본 생성자
    protected RestSessionEntity() {
    }

    // ★ 추가: 휴식 시작 때 쓰는 생성자 (SleepService.startRest 에서 호출)
    //   startedAt 을 자바에서 지금 시각으로 넣는 이유:
    //   JPA는 비어 있는 값도 NULL 로 INSERT 해서 DB 기본값(CURRENT_TIMESTAMP)이 안 먹음 → NOT NULL 오류 방지
    //   endedAt 은 휴식이 끝날 때 채우므로 처음엔 비어 있음(NULL)
    public RestSessionEntity(UserEntity user, SleepRecordEntity sleepRecord, String noiseType) {
        this.user = user;
        this.sleepRecord = sleepRecord;
        this.noiseType = noiseType;          // 끄기면 null
        this.startedAt = LocalDateTime.now();
    }

    // ★ 추가: 휴식 종료 (SleepService.endRest 에서 호출) → 변경 감지로 UPDATE 자동 실행
    public void end(LocalDateTime endedAt) {
        this.endedAt = endedAt;
    }
}
