
package com.onbam.backend.sleep.entity;

import com.onbam.backend.user.entity.UserEntity;   // ★ 추가: 회원 Entity

import jakarta.persistence.*;
import lombok.Getter;                               // ★ 추가: getter 자동 생성 도구

// 아침 활동 목록 (회원이 직접 만든 활동)
// @Entity : 이 클래스가 DB 테이블과 연결된다는 표시
// @Table  : 연결할 테이블 이름
// @Getter : 모든 필드의 getXxx() 메서드를 자동으로 만들어 줌 (Lombok)
@Entity
@Table(name = "activities")
@Getter
public class ActivityEntity {

    // 활동 번호 (PK)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "activity_id")
    private Long activityId;

    // ★ 추가: 회원 번호 (FK) - 이 활동을 만든 회원
    // @ManyToOne : 회원 1명이 활동을 여러 개 만들 수 있음 (활동 N : 회원 1)
    // @JoinColumn : 실제 FK 컬럼 이름. DB가 NOT NULL 이라 nullable = false
    // LAZY : 회원 정보는 실제로 꺼낼 때만 DB에서 조회
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    // 활동 분류 (사용자가 자유 입력)
    @Column(name = "category", length = 20, nullable = false)
    private String category;

    // 활동명
    @Column(name = "title", length = 100, nullable = false)
    private String title;

    // 활동 소요 시간 (분)
    @Column(name = "duration_min", nullable = false)
    private short durationMin;

    // 기본 생성자 (JPA가 DB 데이터를 객체로 만들 때 사용)
    protected ActivityEntity() {
    }
}
