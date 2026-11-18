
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
}
