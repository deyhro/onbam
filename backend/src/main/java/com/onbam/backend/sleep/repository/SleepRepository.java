package com.onbam.backend.sleep.repository;

import com.onbam.backend.sleep.entity.SleepRecordEntity;
import org.springframework.data.jpa.repository.JpaRepository;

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
//
// 지금은 기본 기능만 둠. 특별한 조회(예: 날짜로 찾기)는 그 기능이 필요한 API를 만들 때 추가
public interface SleepRepository extends JpaRepository<SleepRecordEntity, Long> {
}
