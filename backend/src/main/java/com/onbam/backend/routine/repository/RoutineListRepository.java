package com.onbam.backend.routine.repository;

import com.onbam.backend.routine.entity.RoutineListEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

// routine_list 테이블을 조회·저장하는 창구
// JpaRepository<다룰 Entity, PK 타입> → PK 가 routine_no(Long) 하나라서 Long
// save, findById, findAll, delete 같은 기본 기능이 자동으로 생김
// 특별한 조회(예: 회원별·종류별 목록)는 루틴 API 를 만들 때 추가
public interface RoutineListRepository extends JpaRepository<RoutineListEntity, Long> {

    // [루틴 API에서 추가] 추천 루틴 목록 (user_id 가 NULL 인 루틴), 번호순
    // 메서드 이름만으로 SQL이 만들어짐 :
    //   findBy RoutineType(=종류) And UserIsNull(user_id IS NULL) OrderBy RoutineNo(번호순)
    // 예) findByRoutineTypeAndUserIsNullOrderByRoutineNo("NIGHT") → 1~10번
    List<RoutineListEntity> findByRoutineTypeAndUserIsNullOrderByRoutineNo(String routineType);

    // [루틴 API에서 추가] 이 회원이 직접 추가한 루틴 목록, 번호순
    //   User_UserId : routine_list.user_id (user 필드 안의 userId)
    List<RoutineListEntity> findByRoutineTypeAndUser_UserIdOrderByRoutineNo(String routineType, Long userId);
}