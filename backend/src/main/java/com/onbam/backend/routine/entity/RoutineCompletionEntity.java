package com.onbam.backend.routine.entity;

import com.onbam.backend.user.entity.UserEntity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

// 루틴 완료 상태 (routine_completion 테이블)
// 과거 기록은 남기지 않고 "마지막으로 완료한 날짜"만 저장
// → completed_date 가 오늘이면 완료, 아니면 미완료 (다음 날이 되면 저절로 미완료 = 매일 초기화)
// PK : (user_id + routine_no) 복합 PK → 회원·루틴마다 1줄
@Entity
@Table(name = "routine_completion")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoutineCompletionEntity {

    // 복합 PK (회원 번호 + 루틴 번호) - ChooseRoutineListEntity 와 같은 상자 사용
    @EmbeddedId
    private RoutineUserId id;

    // 회원 (FK → users.user_id) : PK 의 userId 칸과 같은 컬럼
    @MapsId("userId")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private UserEntity user;

    // 루틴 (FK → routine_list.routine_no) : PK 의 routineNo 칸과 같은 컬럼
    @MapsId("routineNo")
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "routine_no")
    private RoutineListEntity routine;

    // 마지막 완료 날짜 (NULL 허용 : 완료를 취소하면 NULL)
    @Column(name = "completed_date")
    private LocalDate completedDate;

    // ★ 저장용 생성자 : 이 루틴을 처음 완료할 때 (루틴 API 의 "완료 표시"에서 호출)
    public RoutineCompletionEntity(UserEntity user, RoutineListEntity routine, LocalDate completedDate) {
        this.id = new RoutineUserId(user.getUserId(), routine.getRoutineNo());
        this.user = user;
        this.routine = routine;
        this.completedDate = completedDate;
    }

    // ★ 수정용 메서드 : 다시 완료 표시 (이미 줄이 있으면 날짜만 바꿈)
    public void complete(LocalDate completedDate) {
        this.completedDate = completedDate;
    }

    // ★ 수정용 메서드 : 완료 취소 → NULL
    public void cancel() {
        this.completedDate = null;
    }
}