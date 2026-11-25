package com.onbam.backend.routine.repository;

import com.onbam.backend.routine.entity.RoutineCompletionEntity;
import com.onbam.backend.routine.entity.RoutineUserId;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

// routine_completion 테이블을 조회·저장하는 창구
// PK 타입 : RoutineUserId (회원 번호 + 루틴 번호 복합 PK)
// 특별한 조회(예: 회원의 오늘 완료 목록)는 루틴 API 를 만들 때 추가
public interface RoutineCompletionRepository extends JpaRepository<RoutineCompletionEntity, RoutineUserId> {

    // [루틴 API에서 추가] 이 회원의 완료 기록 중 한 종류(NIGHT / MORNING)만
    // 목록 조회 때 "오늘 완료했는지(done)"를 한 번에 확인하려고 사용
    List<RoutineCompletionEntity> findByUser_UserIdAndRoutine_RoutineType(Long userId, String routineType);
}