
package com.onbam.backend.sleep.entity;

import com.onbam.backend.user.entity.UserEntity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;          // ★ 이 줄 추가



@Entity
@Table(
    name = "sleep_records",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "uk_sleep_user_date",
            columnNames = {"user_id", "sleep_date"}
        )
    }
)
@Getter                        // ★ 이 줄 추가 (public class 바로 위)
public class SleepRecordEntity {

    // 하룻밤 기록 번호 (PK)
    // MySQL AUTO_INCREMENT와 연결
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "sleep_id")
    private Long sleepId;

    // 회원 번호 (FK)
    // users 테이블의 user_id와 연결
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    // 수면 기준 날짜
    @Column(name = "sleep_date", nullable = false)
    private LocalDate sleepDate;

    // 취침 알림 반응
    @Column(name = "alarm_response", length = 20, nullable = false)
    private String alarmResponse;

    // 실제 잠든 시각
    @Column(name = "sleep_started_at")
    private LocalDateTime sleepStartedAt;

    // 기상 확인 시각
    @Column(name = "woke_at")
    private LocalDateTime wokeAt;

    // 기본 생성자
    protected SleepRecordEntity() {
    }
}
