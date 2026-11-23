package com.onbam.backend.sleep.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;  


@Entity
@Table(
    name = "morning_checkins",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_checkin_sleep",
            columnNames = {"sleep_id"}
        )
    }
)
@Getter
public class MorningCheckinEntity {

    // 체크 번호 (PK)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "checkin_id")
    private Long checkinId;

    // 하룻밤 기록 번호 (FK)
    // 하나의 수면 기록에 하나의 아침 체크인이 연결됨
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sleep_id", nullable = false)
    private SleepRecordEntity sleepRecord;

    // 수면 만족도
    // MySQL TINYINT와 연결
    @Column(name = "satisfaction", nullable = false)
    private byte satisfaction;

    // 체크 시각
    // MySQL 기본값은 CURRENT_TIMESTAMP
    @Column(name = "checked_at", nullable = false)
    private LocalDateTime checkedAt;

    // 기본 생성자
    protected MorningCheckinEntity() {
    }

    // ★ 추가: 처음 만족도를 저장할 때 쓰는 생성자 (SleepService.saveMorningCheckin 에서 호출)
    //   checkedAt 을 자바에서 직접 넣는 이유:
    //   JPA는 INSERT 할 때 모든 컬럼을 넣는데, 비어 있으면 NULL 을 넣어서 DB 기본값(CURRENT_TIMESTAMP)이 안 먹음
    //   → checked_at 이 NOT NULL 이라 오류가 나므로 지금 시각을 직접 넣음
    public MorningCheckinEntity(SleepRecordEntity sleepRecord, byte satisfaction) {
        this.sleepRecord = sleepRecord;
        this.satisfaction = satisfaction;
        this.checkedAt = LocalDateTime.now();
    }

    // ★ 추가: 이미 저장한 만족도를 다시 고칠 때 (같은 아침에 점수를 바꾼 경우)
    //   체크 시각도 고친 시각으로 바꿈 → 메인 화면의 "가장 최근 만족도"가 바뀐 점수로 보임
    public void changeSatisfaction(byte satisfaction) {
        this.satisfaction = satisfaction;
        this.checkedAt = LocalDateTime.now();
    }
}
