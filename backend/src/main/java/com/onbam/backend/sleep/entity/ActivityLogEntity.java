package com.onbam.backend.sleep.entity;

import jakarta.persistence.*;
import lombok.Getter;

// 아침 활동 기록 : 어느 하룻밤(아침)에 어떤 활동을 골랐고, 완료했는지
// uniqueConstraints : 같은 날 같은 활동을 두 번 고르지 못하게 하는 DB 규칙(UNIQUE)을 알려 줌
@Entity
@Table(
    name = "activity_logs",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "UQ_activity_logs_sleep_activity",
            columnNames = {"sleep_id", "activity_id"}
        )
    }
)
@Getter
public class ActivityLogEntity {

    // 활동 기록 번호 (PK)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "log_id")
    private Long logId;

    // 하룻밤 기록 번호 (FK)
    // @ManyToOne : 하룻밤 1개에 활동 기록이 여러 개 (하루에 여러 활동 선택 가능)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "sleep_id", nullable = false)
    private SleepRecordEntity sleepRecord;

    // 활동 번호 (FK)
    // @ManyToOne : 활동 1개가 여러 날의 기록에 쓰일 수 있음
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id", nullable = false)
    private ActivityEntity activity;

    // 완료 여부 (Y = 완료, N = 미완료, 기본 N)
    // columnDefinition = "CHAR(1)" : DB가 CHAR(1)이라 서버 시작 시 테이블 검사(validate)를 통과시키려고 지정
    // = "N" : JPA는 INSERT 때 null도 그대로 넣어서 DB 기본값이 안 먹으므로 자바에도 같은 기본값을 둠
    @Column(name = "done_yn", nullable = false, columnDefinition = "CHAR(1)")
    private String doneYn = "N";

    // 기본 생성자
    protected ActivityLogEntity() {
    }
}
