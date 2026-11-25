package com.onbam.backend.routine.repository;

import com.onbam.backend.routine.entity.RoutineCompletionEntity;
import com.onbam.backend.routine.entity.RoutineUserId;
import org.springframework.data.jpa.repository.JpaRepository;

// routine_completion 테이블을 조회·저장하는 창구
// PK 타입 : RoutineUserId (회원 번호 + 루틴 번호 복합 PK)
// 특별한 조회(예: 회원의 오늘 완료 목록)는 루틴 API 를 만들 때 추가
public interface RoutineCompletionRepository extends JpaRepository<RoutineCompletionEntity, RoutineUserId> {
}