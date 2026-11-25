package com.onbam.backend.routine.repository;

import com.onbam.backend.routine.entity.RoutineListEntity;
import org.springframework.data.jpa.repository.JpaRepository;

// routine_list 테이블을 조회·저장하는 창구
// JpaRepository<다룰 Entity, PK 타입> → PK 가 routine_no(Long) 하나라서 Long
// save, findById, findAll, delete 같은 기본 기능이 자동으로 생김
// 특별한 조회(예: 회원별·종류별 목록)는 루틴 API 를 만들 때 추가
public interface RoutineListRepository extends JpaRepository<RoutineListEntity, Long> {
}