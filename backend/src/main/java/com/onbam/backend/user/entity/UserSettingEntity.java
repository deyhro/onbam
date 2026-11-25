package com.onbam.backend.user.entity;

// JPA에서 사용하는 어노테이션 가져오기
import jakarta.persistence.*;

// MySQL TIME 자료형과 연결하기 위한 Java 자료형
import java.time.LocalTime;

// 요일별 시각(7칸 목록)을 담기 위한 Java 자료형
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

// Hibernate: 자바 List ↔ DB JSON 컬럼 자동 변환에 사용 (EmotionEntity의 all_scores와 같은 방식)
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

// Lombok: getter와 기본 생성자를 자동으로 만들어 줌
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 이 클래스가 JPA Entity임을 선언
@Entity

// 실제로 연결할 DB 테이블 이름 지정
@Table(name = "user_settings")

// 모든 필드의 getXxx() 메서드 자동 생성
@Getter

// JPA가 DB 데이터를 객체로 만들 때 필요한 "빈 생성자"
// PROTECTED : 우리 코드에서 실수로 new UserSettingEntity() 하지 못하게 막음
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserSettingEntity {

    // 개인 설정 번호
    // @Id : 기본키(PK) 지정
    // @GeneratedValue : MySQL AUTO_INCREMENT와 연결
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "setting_id")
    private Long settingId;


    // 회원 번호 (외래키 FK)
    // UserEntity와 연결
    //
    // @ManyToOne : 여러 설정 데이터가 하나의 회원에 연결될 수 있음
    // @JoinColumn : 실제 외래키 컬럼 이름 지정
    // nullable = false : DB에서 NOT NULL이므로 필수값 지정
    //
    // ★ 닉네임은 따로 저장하지 않고 user.getNick()으로 꺼내 씀
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;


    // 밤토리 캐릭터
    // VARCHAR(20), NOT NULL
    @Column(name = "character_type", nullable = false, length = 20)
    private String characterType;


    // 목표 취침 시각 (기본 23:00)
    // MySQL TIME과 Java LocalTime 연결
    //
    // ★ 왜 자바에도 기본값을 쓰나?
    //   JPA는 INSERT할 때 값이 null이어도 "NULL"을 그대로 넣어 버림
    //   → DB의 DEFAULT가 작동하지 않고 NOT NULL 에러가 남
    //   그래서 자바 쪽에도 똑같은 기본값을 미리 넣어 둠
    @Column(name = "bed_time", nullable = false)
    private LocalTime bedTime = LocalTime.of(23, 0);


    // 목표 기상 시각 (기본 07:00)
    @Column(name = "wakeup_time", nullable = false)
    private LocalTime wakeupTime = LocalTime.of(7, 0);


    // 요일별 취침 시각 (JSON, NOT NULL)
    // 월~일 순서 7칸, 각 칸은 "HH:MM" 또는 null (null = 그 요일은 알람 안 울림)
    // 예: ["23:30","23:30","23:30","23:30","23:30",null,null] → 월~금만 알람
    //
    // @JdbcTypeCode(SqlTypes.JSON) : 자바 List를 DB에 JSON 배열로 저장하고, 꺼낼 때 다시 List로 바꿔 줌
    // columnDefinition = "json" : DB 컬럼이 JSON 자료형임을 알려 줌 (서버 켤 때 validate 검사용)
    //
    // 기본값 : 7일 모두 "23:00" (위의 bedTime 기본값과 같음)
    //   Collections.nCopies(7, "23:00") : "23:00"을 7번 넣은 목록을 만듦
    //   new ArrayList<>(...) : 나중에 값을 바꿀 수 있는 목록으로 감싸 줌
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "bed_times", nullable = false, columnDefinition = "json")
    private List<String> bedTimes = new ArrayList<>(Collections.nCopies(7, "23:00"));


    // 요일별 기상 시각 (JSON, NOT NULL)
    // bedTimes와 같은 요일 칸이 null이어야 함 (취침·기상 알람은 같은 요일에 적용)
    // 기본값 : 7일 모두 "07:00" (위의 wakeupTime 기본값과 같음)
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "wakeup_times", nullable = false, columnDefinition = "json")
    private List<String> wakeupTimes = new ArrayList<>(Collections.nCopies(7, "07:00"));


    // 수면 사운드 종류 (기본 S004 : 차 안의 빗소리)
    // S001 강의실의 타이핑 소리 / S002 바스락 낙엽 소리 / S003 싱잉볼 울림
    // S004 차 안의 빗소리 / S005 처마 밑 빗소리 / S006 잔잔한 파도 소리
    // VARCHAR(20), NOT NULL
    @Column(name = "noise_type", nullable = false, length = 20)
    private String noiseType = "S004";


    // 수면 사운드 음량 (기본 50)

    // MySQL TINYINT와 Java Byte 연결
    @Column(name = "noise_volume", nullable = false)
    private Byte noiseVolume = 50;


    // 취침 알림 토글 (Y = 켜짐, N = 꺼짐, 기본 N)
    // columnDefinition = "CHAR(1)" :
    //   자바 String은 기본적으로 VARCHAR로 취급됨
    //   DB는 CHAR(1)이라서, 서버 켤 때 테이블 검사(validate)에서 에러가 나지 않도록 알려 줌
    @Column(name = "bed_alarm_yn", nullable = false, columnDefinition = "CHAR(1)")
    private String bedAlarmYn = "N";


    // 기상 알림 토글 (기본 N)
    @Column(name = "wakeup_alarm_yn", nullable = false, columnDefinition = "CHAR(1)")
    private String wakeupAlarmYn = "N";


    // 다크모드 토글 (기본 N)
    @Column(name = "dark_mode_yn", nullable = false, columnDefinition = "CHAR(1)")
    private String darkModeYn = "N";


    // ===== 처음 설정을 만들 때 쓰는 생성자 =====
    // 회원과 캐릭터만 받고, 나머지는 위의 기본값이 그대로 들어감
    public UserSettingEntity(UserEntity user, String characterType) {
        this.user = user;
        this.characterType = characterType;
    }


    // ===== 설정 수정 메서드 =====
    // 값이 들어온 것(null이 아닌 것)만 바꿈 → 토글 하나만 바꾸는 요청도 처리 가능
    // setter를 전부 열지 않고, 이 메서드 하나로만 바뀌게 해서 안전하게 관리
    public void update(String characterType, LocalTime bedTime, LocalTime wakeupTime,
                       String noiseType, Integer noiseVolume,
                       String bedAlarmYn, String wakeupAlarmYn, String darkModeYn,
                       List<String> bedTimes, List<String> wakeupTimes) {

        if (characterType != null) this.characterType = characterType;
        if (bedTime != null)       this.bedTime = bedTime;
        if (wakeupTime != null)    this.wakeupTime = wakeupTime;
        if (noiseType != null)     this.noiseType = noiseType;
        if (noiseVolume != null)   this.noiseVolume = noiseVolume.byteValue(); // Integer → Byte 변환
        if (bedAlarmYn != null)    this.bedAlarmYn = bedAlarmYn;
        if (wakeupAlarmYn != null) this.wakeupAlarmYn = wakeupAlarmYn;
        if (darkModeYn != null)    this.darkModeYn = darkModeYn;
        // 요일별 시각 : 규칙 검사(7칸, 같은 요일 null 등)는 Service에서 끝내고 들어옴
        if (bedTimes != null)      this.bedTimes = bedTimes;
        if (wakeupTimes != null)   this.wakeupTimes = wakeupTimes;
    }
}
