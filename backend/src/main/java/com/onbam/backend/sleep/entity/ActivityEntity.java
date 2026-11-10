
package com.onbam.backend.sleep.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "activities")
public class ActivityEntity {

    // 활동 번호 (PK)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "activity_id")
    private Long activityId;

    // 활동 분류
    @Column(name = "category", length = 20, nullable = false)
    private String category;

    // 활동명
    @Column(name = "title", length = 100, nullable = false)
    private String title;

    // 활동 소요 시간 (분)
    @Column(name = "duration_min", nullable = false)
    private Integer durationMin;

    // 기본 생성자
    protected ActivityEntity() {
    }
}
