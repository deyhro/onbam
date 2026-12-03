package com.onbam.backend.routine.entity;

import com.onbam.backend.user.entity.UserEntity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;

// 날짜별 루틴 기록 (routine_daily_log 테이블)
// - 그날 고른 루틴 목록을 복사해 두고, 루틴마다 실천했는지 저장
// - 하루 · 회원 · 루틴마다 1줄 → 그날 고른 루틴 개수 = 그날 줄 수
// - 루틴 이름 · 이모지를 복사해 두기 때문에, 나중에 루틴을 지워도 지난 기록은 그날 이름 그대로 보임
// PK : log_id (자동 번호)
//   → 루틴을 지우면 routine_no 가 NULL 이 되어서 (회원 + 루틴) 복합 PK 로는 줄을 구분할 수 없기 때문
@Entity
@Table(name = "routine_daily_log")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoutineDailyLogEntity {

    // 기록 번호 (PK, AUTO_INCREMENT)
    // IDENTITY : 번호는 DB 가 자동으로 매김
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "log_id")
    private Long logId;

    // 회원 (FK → users.user_id, NOT NULL)
    // @ManyToOne : 회원 1명이 기록을 여러 줄 가짐 (기록 N : 회원 1)
    // LAZY : 회원 정보는 실제로 꺼낼 때만 DB 에서 조회
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;

    // 루틴 하루 (NOT NULL) : 앱이 계산해서 보낸 날짜 (그날 요일의 기상 시간 1시간 전에 바뀜)
    @Column(name = "routine_date", nullable = false)
    private LocalDate routineDate;

    // 루틴 종류 : NIGHT 취침 전 / MORNING 기상 후 (DB CHECK)
    // 루틴을 지우면 routine 이 NULL 이 되어 종류를 다시 찾을 수 없으므로 따로 복사해 둠
    @Column(name = "routine_type", nullable = false, length = 10)
    private String routineType;

    // 루틴 (FK → routine_list.routine_no, NULL 허용)
    // 직접 추가한 루틴을 지우면 DB 의 ON DELETE SET NULL 규칙으로 NULL 이 됨 (기록 줄은 남음)
    // nullable 을 따로 쓰지 않음 → 기본값이 NULL 허용 (DB 도 NULL 허용)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "routine_no")
    private RoutineListEntity routine;

    // 그날 루틴 이름 (복사본, NOT NULL, 최대 50자 : routine_list.routine_name 과 같은 길이)
    @Column(name = "routine_name", nullable = false, length = 50)
    private String routineName;

    // 그날 루틴 이모지 (복사본, NULL 허용 : 추천 루틴 · 이모지를 안 고른 루틴은 NULL)
    @Column(name = "routine_emoji", length = 16)
    private String routineEmoji;

    // 그날 출력 순서 (NOT NULL, MySQL SMALLINT ↔ 자바 short)
    @Column(name = "routine_order", nullable = false)
    private short routineOrder;

    // 실천 여부 : Y 실천 / N 미실천 (DB CHECK, 기본 N)
    // columnDefinition = "CHAR(1)" : DB 가 char(1) 이라 서버 시작 검사(validate)를 통과하도록 타입을 명시
    @Column(name = "done_yn", nullable = false, columnDefinition = "CHAR(1)")
    private String doneYn = "N";

    // ★ 저장용 생성자 : 그날 기록을 처음 만들 때 (루틴 API 의 "완료 표시" · "고른 루틴 저장"에서 호출)
    //   - 루틴의 종류 · 이름 · 이모지를 그 순간 값으로 복사
    //   - 처음에는 미실천(N)
    public RoutineDailyLogEntity(UserEntity user, LocalDate routineDate, RoutineListEntity routine, short routineOrder) {
        this.user = user;
        this.routineDate = routineDate;
        this.routine = routine;
        this.routineType = routine.getRoutineType();
        this.routineName = routine.getRoutineName();
        this.routineEmoji = routine.getRoutineEmoji();
        this.routineOrder = routineOrder;
        this.doneYn = "N";
    }

    // ★ 수정용 메서드 : 그날 고른 목록의 순서가 바뀌었을 때
    //   @Transactional 안에서 호출하면 변경 감지로 UPDATE 자동 실행
    public void changeOrder(short routineOrder) {
        this.routineOrder = routineOrder;
    }

    // ★ [12/3 추가] 수정용 메서드 : 지워진 루틴의 줄(routine = NULL)을 새 루틴에 다시 연결
    //   예) 오늘 실천한 "원숭이 따라하기"를 지웠다가 같은 이름으로 다시 추가 → 새 줄을 만들지 않고 이 줄을 이어 씀
    //       (안 하면 그날 기록 · 리포트에 같은 루틴이 두 줄로 보임)
    //   실천 여부(doneYn)는 그대로 둠 → 오늘 이미 한 건 그대로 인정
    //   이름 · 이모지는 새 루틴 값으로 다시 복사 (이름은 같지만 이모지는 바뀌었을 수 있음)
    //   @Transactional 안에서 호출하면 변경 감지로 UPDATE 자동 실행
    public void relink(RoutineListEntity routine) {
        this.routine = routine;
        this.routineName = routine.getRoutineName();
        this.routineEmoji = routine.getRoutineEmoji();
    }

    // ★ 수정용 메서드 : 실천 표시 (Y)
    public void complete() {
        this.doneYn = "Y";
    }

    // ★ 수정용 메서드 : 실천 취소 (N)
    public void cancel() {
        this.doneYn = "N";
    }

    // 실천했는지 (Y 이면 true)
    // 6단계(목록을 바꿔도 실천한 루틴은 남기기)와 8단계(리포트 done 값)에서 사용
    public boolean isDone() {
        return "Y".equals(this.doneYn);
    }
}