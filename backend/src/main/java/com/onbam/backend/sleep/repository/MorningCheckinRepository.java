package com.onbam.backend.sleep.repository;

import com.onbam.backend.sleep.entity.MorningCheckinEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

// morning_checkins 테이블을 조회하는 창구
// JpaRepository<다룰 Entity, PK 타입> 을 상속하면 save, findById 같은 기본 기능이 자동으로 생김
public interface MorningCheckinRepository extends JpaRepository<MorningCheckinEntity, Long> {

    // 이 회원의 "가장 최근" 아침 체크인 1개 찾기
    //
    // 메서드 이름을 규칙대로 쓰면 스프링이 SQL을 자동으로 만들어 줌. 이름을 조각내서 읽으면:
    //   findFirst                    → 첫 번째 1개만
    //   By SleepRecord_User_UserId   → 체크인 → 수면기록(sleepRecord) → 회원(user) → 회원번호(userId) 로 찾기
    //   OrderBy CheckedAt Desc       → 체크 시각이 늦은 순(최신순)으로 정렬
    //
    // 실제로 만들어지는 SQL (대략):
    //   SELECT m.* FROM morning_checkins m
    //   JOIN sleep_records s ON m.sleep_id = s.sleep_id
    //   WHERE s.user_id = ?
    //   ORDER BY m.checked_at DESC
    //   LIMIT 1
    //
    // Optional : 체크인 기록이 하나도 없을 수도 있어서 "비어 있을 수 있는 상자"로 받음
    Optional<MorningCheckinEntity> findFirstBySleepRecord_User_UserIdOrderByCheckedAtDesc(Long userId);

    // ★ 추가: 이 수면 기록에 이미 저장된 체크인 찾기 (아침 체크인 저장 PUT 에서 "새로 만들지 / 고칠지" 판단)
    //   SQL : SELECT * FROM morning_checkins WHERE sleep_id = ?
    //   (sleep_id 는 UNIQUE 라서 많아야 1건 → Optional)
    Optional<MorningCheckinEntity> findBySleepRecord_SleepId(Long sleepId);

    // ★ 추가 (리포트) : 이 회원의 기준 날짜(sleep_date)가 from ~ to 사이인 아침 체크인들
    //   join fetch m.sleepRecord : 체크인을 꺼낼 때 연결된 수면 기록도 같이 꺼냄
    //     (안 하면 Service 에서 getSleepRecord().getSleepDate() 할 때마다 DB 에 또 물어봄)
    //   s.user.userId : 수면 기록 → 회원 → 회원 번호
    //   between :from and :to : 양 끝 날짜 포함 (예: 11/01 ~ 11/30)
    //   정렬 : 날짜순, 같은 날짜면 수면 기록 번호순 (11/26 부터 하루에 기록이 여러 건일 수 있음)
    //
    //   실제 SQL (대략) :
    //     SELECT m.*, s.* FROM morning_checkins m
    //     JOIN sleep_records s ON m.sleep_id = s.sleep_id
    //     WHERE s.user_id = ? AND s.sleep_date BETWEEN ? AND ?
    //     ORDER BY s.sleep_date ASC, s.sleep_id ASC
    //   (인덱스 idx_sleep_user_date(user_id, sleep_date) 를 사용)
    @Query("select m from MorningCheckinEntity m join fetch m.sleepRecord s"
            + " where s.user.userId = :userId and s.sleepDate between :from and :to"
            + " order by s.sleepDate asc, s.sleepId asc")
    List<MorningCheckinEntity> findCheckinsForReport(@Param("userId") Long userId,
                                                     @Param("from") LocalDate from,
                                                     @Param("to") LocalDate to);
}
