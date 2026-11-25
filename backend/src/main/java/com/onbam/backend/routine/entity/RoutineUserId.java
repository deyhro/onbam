package com.onbam.backend.routine.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AccessLevel;
import lombok.EqualsAndHashCode;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.io.Serializable;

// 복합 PK(기본키) 클래스 : (회원 번호 + 루틴 번호)
// choose_routine_list, routine_completion 두 테이블이 똑같은 PK 모양이라 이 클래스 하나를 같이 씀
//
// ★ 왜 따로 클래스를 만드나?
//   JPA 는 PK 를 "값 하나"로 다루는데, 이 테이블들은 PK 가 컬럼 2개(user_id + routine_no)라서
//   두 값을 한 상자에 담은 클래스가 필요함
//
// @Embeddable          : 다른 Entity 안에 "끼워 넣는" 값 묶음이라는 표시
// Serializable         : JPA 규칙 - 복합 PK 클래스는 반드시 Serializable 을 구현해야 함
// @EqualsAndHashCode   : JPA 규칙 - 두 PK 가 같은지 비교할 수 있어야 함 (userId, routineNo 가 둘 다 같으면 같은 PK)
// @NoArgsConstructor   : JPA 가 쓰는 빈 생성자
@Embeddable
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@EqualsAndHashCode
public class RoutineUserId implements Serializable {

    // 회원 번호 (user_id 컬럼)
    @Column(name = "user_id")
    private Long userId;

    // 루틴 번호 (routine_no 컬럼)
    @Column(name = "routine_no")
    private Long routineNo;

    // 두 번호로 PK 만들기 (아래 두 Entity 의 생성자에서 사용)
    public RoutineUserId(Long userId, Long routineNo) {
        this.userId = userId;
        this.routineNo = routineNo;
    }
}