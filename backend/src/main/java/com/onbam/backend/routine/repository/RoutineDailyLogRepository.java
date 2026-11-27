package com.onbam.backend.routine.repository;

import com.onbam.backend.routine.entity.RoutineDailyLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

// routine_daily_log 테이블을 조회·저장하는 창구
// PK 타입 : Long (log_id 자동 번호)
// 저장(save) · 삭제(deleteAll) 는 JpaRepository 에 이미 있어서 따로 만들지 않음
public interface RoutineDailyLogRepository extends JpaRepository<RoutineDailyLogEntity, Long> {

    // [6단계 루틴 API] 이 회원의 그날 기록 중 한 종류(NIGHT / MORNING)만, 출력 순서대로
    //   완료 표시 · 고른 루틴 저장 때 "그날 기록이 이미 있는지, 어느 줄을 바꿀지" 확인
    //   User_UserId : 회원 번호 / RoutineDate : 루틴 하루 / RoutineType : 루틴 종류
    // 예) findByUser_UserIdAndRoutineDateAndRoutineTypeOrderByRoutineOrder(1002L, 2026-11-27, "NIGHT")
    List<RoutineDailyLogEntity> findByUser_UserIdAndRoutineDateAndRoutineTypeOrderByRoutineOrder(
            Long userId, LocalDate routineDate, String routineType);

    // [8단계 일별 리포트] 이 회원의 그날 기록 전부(취침 + 기상), 출력 순서대로
    //   취침 / 기상으로 나누는 건 ReportService 에서 함
    //   LogIdAsc : 순서 번호가 같을 때를 대비한 두 번째 정렬 (먼저 만든 줄이 앞)
    // 예) findByUser_UserIdAndRoutineDateOrderByRoutineOrderAscLogIdAsc(1002L, 2026-11-27)
    List<RoutineDailyLogEntity> findByUser_UserIdAndRoutineDateOrderByRoutineOrderAscLogIdAsc(
            Long userId, LocalDate routineDate);
}