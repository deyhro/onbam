package com.onbam.backend.routine.entity;

import com.onbam.backend.user.entity.UserEntity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 사용자 선택 루틴 (choose_routine_list 테이블)
// 회원이 고른 루틴과 화면에 보이는 순서
// PK : (user_id + routine_no) 복합 PK → 같은 회원이 같은 루틴을 두 번 고를 수 없음
@Entity
@Table(name = "choose_routine_list")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class ChooseRoutineListEntity {

    // 복합 PK (회원 번호 + 루틴 번호)
    // @EmbeddedId : RoutineUserId 상자 하나를 PK 로 사용
    @EmbeddedId
    private RoutineUserId id;

    // 회원 (FK → users.user_id)
    // @MapsId("userId") : 이 연결의 회원 번호를 PK 상자의 userId 칸에 그대로 사용
    //                     → user_id 컬럼 하나가 "PK 이면서 FK" 역할을 함
    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private UserEntity user;

    // 루틴 (FK → routine_list.routine_no)
    // @MapsId("routineNo") : 루틴 번호를 PK 상자의 routineNo 칸에 그대로 사용
    @MapsId("routineNo")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "routine_no")
    private RoutineListEntity routine;

    // 출력 순서 (NOT NULL, MySQL SMALLINT ↔ 자바 short)
    @Column(name = "routine_order", nullable = false)
    private short routineOrder;

    // ★ 저장용 생성자 : 회원이 루틴을 고를 때 (루틴 API 의 "고른 루틴 저장"에서 호출)
    public ChooseRoutineListEntity(UserEntity user, RoutineListEntity routine, short routineOrder) {
        this.id = new RoutineUserId(user.getUserId(), routine.getRoutineNo());
        this.user = user;
        this.routine = routine;
        this.routineOrder = routineOrder;
    }

    // ★ 수정용 메서드 : 순서를 바꿀 때 (드래그로 순서 변경)
    //   @Transactional 안에서 호출하면 변경 감지로 UPDATE 자동 실행
    public void changeOrder(short routineOrder) {
        this.routineOrder = routineOrder;
    }
}