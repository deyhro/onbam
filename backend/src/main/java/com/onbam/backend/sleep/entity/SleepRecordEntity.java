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


    // 실제 잠든 시각
    @Column(name = "sleep_started_at")
    private LocalDateTime sleepStartedAt;

    // 기상 확인 시각
    @Column(name = "woke_at")
    private LocalDateTime wokeAt;

    // 기본 생성자
    protected SleepRecordEntity() {
    }

    // ★ 추가: 새 수면 기록을 만들 때 쓰는 생성자 (SleepService.createSleepRecord 에서 호출)
    //   회원과 기준 날짜만 받음 → 잠든 시각·기상 시각은 처음엔 비어 있음(NULL)
    //   (아침에 수면 모드 없이 만족도만 저장하는 날도 있어서, 만들 때 잠든 시각을 넣지 않음)
    public SleepRecordEntity(UserEntity user, LocalDate sleepDate) {
        this.user = user;
        this.sleepDate = sleepDate;
    }

    // ★ 추가: 잠든 시각 / 기상 시각 저장 (SleepService.updateSleepRecord 에서 호출)
    //   들어온 값만 바꿈 (null 이면 기존 값 그대로)
    //   @Transactional 안에서 호출하면 메서드가 끝날 때 JPA가 바뀐 값을 알아채고 UPDATE 를 자동 실행 (변경 감지)
    public void updateTimes(LocalDateTime sleepStartedAt, LocalDateTime wokeAt) {
        if (sleepStartedAt != null) this.sleepStartedAt = sleepStartedAt;
        if (wokeAt != null)         this.wokeAt = wokeAt;
    }
}
