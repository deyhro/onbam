package com.onbam.backend.user.entity;

// JPA에서 사용하는 어노테이션 가져오기
import jakarta.persistence.*;

// MySQL TIME 자료형과 연결하기 위한 Java 자료형
import java.time.LocalTime;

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
                       String bedAlarmYn, String wakeupAlarmYn, String darkModeYn) {

        if (characterType != null) this.characterType = characterType;
        if (bedTime != null)       this.bedTime = bedTime;
        if (wakeupTime != null)    this.wakeupTime = wakeupTime;
        if (noiseType != null)     this.noiseType = noiseType;
        if (noiseVolume != null)   this.noiseVolume = noiseVolume.byteValue(); // Integer → Byte 변환
        if (bedAlarmYn != null)    this.bedAlarmYn = bedAlarmYn;
        if (wakeupAlarmYn != null) this.wakeupAlarmYn = wakeupAlarmYn;
        if (darkModeYn != null)    this.darkModeYn = darkModeYn;
    }
}
