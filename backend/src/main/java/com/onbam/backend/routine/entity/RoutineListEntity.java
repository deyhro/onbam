package com.onbam.backend.routine.entity;

import com.onbam.backend.user.entity.UserEntity;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 전체 루틴 목록 (routine_list 테이블)
// - 추천 루틴 20개 : 관리자가 SQL로 미리 넣어 둠 (routine_add = 'N', user_id = NULL)
// - 직접 추가 루틴 : 회원이 앱에서 만든 루틴 (routine_add = 'Y', user_id = 만든 회원)
//
// @Entity  : 이 클래스가 DB 테이블과 연결된다는 표시
// @Getter  : 모든 필드의 getXxx() 메서드를 자동으로 만들어 줌
// @NoArgsConstructor(PROTECTED) : JPA가 DB 데이터를 객체로 만들 때 쓰는 빈 생성자 (우리 코드에서는 못 쓰게 막음)
@Entity
@Table(name = "routine_list")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RoutineListEntity {

    // 루틴 번호 (PK, AUTO_INCREMENT) : 추천 루틴은 1~20, 직접 추가 루틴은 21번부터
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "routine_no")
    private Long routineNo;

    // 루틴 이름 (NOT NULL, 최대 50자)
    @Column(name = "routine_name", nullable = false, length = 50)
    private String routineName;

    // 루틴 설명 (토리 안내 문구, 직접 추가 루틴은 NULL)
    @Column(name = "routine_desc", length = 255)
    private String routineDesc;

    // 루틴 이모지 (직접 추가 루틴만, 추천 루틴은 NULL → 앱에 고정된 이모지 사용)
    // VARCHAR(16), NULL 허용 : 국기·피부색 조합 이모지는 여러 글자로 이루어져 16칸 여유를 둠
    @Column(name = "routine_emoji", length = 16)
    private String routineEmoji;

    // 루틴 종류 : NIGHT 취침 전 / MORNING 기상 후 (DB CHECK)
    @Column(name = "routine_type", nullable = false, length = 10)
    private String routineType;

    // 직접 추가 여부 : Y 직접 추가 / N 추천 (DB CHECK, 기본 N)
    // columnDefinition = "CHAR(1)" : DB가 char(1)이라 서버 시작 검사(validate)를 통과하도록 타입을 명시
    @Column(name = "routine_add", nullable = false, columnDefinition = "CHAR(1)")
    private String routineAdd = "N";

    // 루틴을 만든 회원 (FK → users.user_id, 추천 루틴은 NULL)
    // @ManyToOne : 회원 1명이 루틴을 여러 개 만들 수 있음 (루틴 N : 회원 1)
    // nullable 을 따로 쓰지 않음 → 기본값이 NULL 허용 (DB도 NULL 허용)
    // LAZY : 회원 정보는 실제로 꺼낼 때만 DB에서 조회
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private UserEntity user;

    // ★ 저장용 생성자 : 회원이 루틴을 직접 추가할 때 (루틴 API 의 "직접 추가"에서 호출)
    //   추천 루틴은 SQL로 넣으므로 이 생성자를 쓰지 않음
    //   - routineAdd = "Y" : 직접 추가한 루틴 표시
    //   - routineDesc 는 넣지 않음 (직접 추가 루틴은 설명 없음 → NULL, 앱이 공통 안내 문구를 보여 줌)
    //   - routineEmoji : 사용자가 고른 이모지 1개 (안 골랐으면 null → DB NULL)
    public RoutineListEntity(UserEntity user, String routineName, String routineType, String routineEmoji) {
        this.user = user;
        this.routineName = routineName;
        this.routineType = routineType;
        this.routineEmoji = routineEmoji;
        this.routineAdd = "Y";
    }
}