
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

    // 휴식 시작 계기
    @Column(name = "start_trigger", length = 20, nullable = false)
    private String startTrigger;

    // 재생 소리 종류
    @Column(name = "noise_type", length = 20, nullable = false)
    private String noiseType;

    // 휴식 시작 시각
    // MySQL 기본값은 CURRENT_TIMESTAMP
    @Column(name = "started_at", nullable = false)
    private LocalDateTime startedAt;

    // 휴식 종료 시각
    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    // 휴식 종료 사유
    @Column(name = "end_reason", length = 20)
    private String endReason;

    // 기본 생성자
    protected RestSessionEntity() {
    }
}
