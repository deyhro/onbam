
package com.onbam.backend.user.entity;

// JPA에서 사용하는 어노테이션 가져오기
import jakarta.persistence.*;

// MySQL TIME 자료형과 연결하기 위한 Java 자료형
import java.time.LocalTime;

// 이 클래스가 JPA Entity임을 선언
@Entity

// 실제로 연결할 DB 테이블 이름 지정
@Table(name = "user_settings")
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
    // 주의: user_id를 별도의 @Column으로 또 선언하지 않음
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private UserEntity user;


    // 밤토리 캐릭터
    // VARCHAR(20), NOT NULL
    @Column(name = "character_type", nullable = false, length = 20)
    private String characterType;


    // 목표 취침 시각
    // MySQL TIME과 Java LocalTime 연결
    @Column(name = "bed_time", nullable = false)
    private LocalTime bedTime;


    // 목표 기상 시각
    // MySQL TIME과 Java LocalTime 연결
    @Column(name = "wakeup_time", nullable = false)
    private LocalTime wakeupTime;


    // 백색 소음 종류
    // VARCHAR(20), NOT NULL
    @Column(name = "noise_type", nullable = false, length = 20)
    private String noiseType;


    // 백색 소음 음량
    // MySQL TINYINT와 Java Byte 연결
    @Column(name = "noise_volume", nullable = false)
    private Byte noiseVolume;


    // 취침 알림 여부 (Y/N)
    // MySQL CHAR(1), NOT NULL, 기본값 'N'
    @Column(name = "bed_alarm_yn", nullable = false, length = 1)
    private String bedAlarmYn;


    // 기상 알림 여부 (Y/N)
    // MySQL CHAR(1), NOT NULL, 기본값 'N'
    @Column(name = "wakeup_alarm_yn", nullable = false, length = 1)
    private String wakeupAlarmYn;


    // 다크모드 여부 (Y/N)
    // MySQL CHAR(1), NOT NULL, 기본값 'N'
    @Column(name = "dark_mode_yn", nullable = false, length = 1)
    private String darkModeYn;

}
