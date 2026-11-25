package com.onbam.backend.routine.repository;

import com.onbam.backend.routine.entity.ChooseRoutineListEntity;
import com.onbam.backend.routine.entity.RoutineUserId;
import org.springframework.data.jpa.repository.JpaRepository;

// choose_routine_list 테이블을 조회·저장하는 창구
// ★ PK 타입이 Long 이 아니라 RoutineUserId (회원 번호 + 루틴 번호 복합 PK)
//   예) findById(new RoutineUserId(1006L, 3L)) → 1006번 회원이 고른 3번 루틴
// 특별한 조회(예: 회원이 고른 루틴을 순서대로)는 루틴 API 를 만들 때 추가
public interface ChooseRoutineListRepository extends JpaRepository<ChooseRoutineListEntity, RoutineUserId> {
}