package com.onbam.backend.sleep.repository;

import com.onbam.backend.sleep.entity.SleepRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

// sleep_records 테이블을 조회·저장하는 창구
//
// ★ class 가 아니라 interface 인 이유:
//   우리는 "이런 기능이 필요하다"고 선언만 하고, 실제 SQL 코드는 스프링이 서버 시작 때 자동으로 만들어 줌
//
// JpaRepository<다룰 Entity, PK 타입> 을 상속하면 아래 기능이 공짜로 생김
//   save(엔티티)     → INSERT 또는 UPDATE
//   findById(번호)   → SELECT ... WHERE PK = ?
//   findAll()        → SELECT 전체
//   deleteById(번호) → DELETE
public interface SleepRepository extends JpaRepository<SleepRecordEntity, Long> {

    // ★ 추가: 이 회원이 이 날짜에 이미 수면 기록이 있는지 (취침 기록 저장 때 중복 확인 → 있으면 409)
    //   메서드 이름 → SQL : SELECT COUNT(*) > 0 FROM sleep_records WHERE user_id = ? AND sleep_date = ?
    //   exists : 있으면 true, 없으면 false
    //   User_UserId : 수면 기록 → 회원(user) → 회원 번호(userId)
    boolean existsByUser_UserIdAndSleepDate(Long userId, LocalDate sleepDate);

    // ★ 추가: 이 회원의 기간 안 수면 기록 목록 (수면 기록 기간 조회 API)
    //   메서드 이름 → SQL :
    //   SELECT * FROM sleep_records WHERE user_id = ? AND sleep_date BETWEEN ? AND ? ORDER BY sleep_date ASC
    //   (user_id + sleep_date 로 찾으므로 UNIQUE 인덱스 uk_sleep_user_date 를 그대로 사용)
    List<SleepRecordEntity> findByUser_UserIdAndSleepDateBetweenOrderBySleepDateAsc(
            Long userId, LocalDate from, LocalDate to);
}
