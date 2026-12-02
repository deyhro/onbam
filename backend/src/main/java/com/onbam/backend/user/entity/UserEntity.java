
package com.onbam.backend.user.entity;

// JPA에서 사용하는 어노테이션 가져오기
import jakarta.persistence.*;

// MySQL DATETIME과 연결하기 위한 자료형
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

// 이 클래스가 DB 테이블과 연결되는 Entity임을 선언
@Entity

// 실제로 연결할 테이블 이름 지정
// 같은 소셜 계정(가입 유형 + 소셜 고유번호)은 한 번만 가입 가능하도록 UNIQUE 설정 (DB의 UQ_users_social 과 동일)
@Table(
    name = "users",
    uniqueConstraints = {
        @UniqueConstraint(
            name = "UQ_users_social",
            columnNames = {"user_type", "login_key"}
        )
    }
)
@Getter
// JPA가 내부에서 쓰는 기본 생성자 (PROTECTED : 직접 new 로 만들지 못하게 막음)
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserEntity {

    // 소셜 로그인으로 신규 가입할 때 사용 (AuthService 에서 호출)
    // 역할 USER, 상태 ACTIVE 는 확정된 기본값
    // 개인정보 동의 여부는 기본값을 몰라서 임시로 "N" (확정되면 수정 필요)
    public static UserEntity createSocialUser(String email, String nick, String loginKey, String userType) {
        UserEntity user = new UserEntity();
        user.email = email;
        user.nick = nick;
        user.loginKey = loginKey;
        user.userType = userType;
        user.userRole = "USER";
        user.userStatus = "ACTIVE";
        user.privacyAgreeYn = "N";
        // [12/2 추가] 이벤트·혜택 안내 동의도 가입할 때는 "N" (동의 화면에서 바뀜)
        //   ※ 자바에서 비워 두면 INSERT 때 NULL 이 들어가서 NOT NULL 오류 → 가입 실패 (DB 기본값이 쓰이지 않음)
        user.newsAgreeYn = "N";
        return user;
    }

    // 회원 번호
    // @Id : 기본키(PK) 지정
    // @GeneratedValue : MySQL AUTO_INCREMENT와 연결
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "user_id")
    private Long userId;

    // 이메일
    // VARCHAR(50), NULL 허용 (카카오는 이메일 권한이 없으면 이메일을 받을 수 없음)
    @Column(name = "email", nullable = true, length = 50)
    private String email;

    // 닉네임
    // VARCHAR(50), NOT NULL
    @Column(name = "nick", nullable = false, length = 50)
    private String nick;

    // 소셜 로그인 고유번호
    // VARCHAR(255), NOT NULL
    @Column(name = "login_key", nullable = false, length = 255)
    private String loginKey;

    // 회원 역할
    // VARCHAR(10), NOT NULL
    @Column(name = "user_role", nullable = false, length = 10)
    private String userRole;

    // 가입 유형
    // VARCHAR(10), NOT NULL
    @Column(name = "user_type", nullable = false, length = 10)
    private String userType;

    // 회원 상태
    // VARCHAR(20), NOT NULL
    @Column(name = "user_status", nullable = false, length = 20)
    private String userStatus;

    // 개인정보 동의 여부
    // MySQL CHAR(1), NOT NULL
    // columnDefinition = "CHAR(1)" : DB가 char(1)이라 Hibernate 검증(validate) 오류가 나지 않도록 타입을 명시
    @Column(name = "privacy_agree_yn", nullable = false, columnDefinition = "CHAR(1)")
    private String privacyAgreeYn;
    
    // [12/2 추가] 이벤트·혜택 안내 수신 동의 여부 (선택 동의)
    // MySQL CHAR(1), NOT NULL, 기본값 'N', CHECK Y/N (CK_users_news_agree_yn)
    // columnDefinition = "CHAR(1)" : 위 개인정보 동의 칸과 같은 이유 (validate 검사용)
    @Column(name = "news_agree_yn", nullable = false, columnDefinition = "CHAR(1)")
    private String newsAgreeYn;

    // 가입 날짜
    // MySQL DATETIME과 Java LocalDateTime 연결
    // insertable = false : INSERT할 때 이 컬럼을 제외
    // MySQL의 DEFAULT CURRENT_TIMESTAMP가 날짜를 자동 입력
    // updatable = false : 가입 날짜는 수정하지 않도록 설정
    @Column(
        name = "joined_at",
        nullable = false,
        insertable = false,
        updatable = false
    )
    private LocalDateTime joinedAt;

    // ===== 값 바꾸기 메서드 (Setter 대신 필요한 것만 만듦) =====
    // @Transactional 안에서 호출하면, 메서드가 끝날 때 JPA가 바뀐 값을 알아채고 UPDATE를 자동 실행 (변경 감지)

    // 닉네임 변경 (UserService.changeNick 에서 호출)
    public void changeNick(String nick) {
        this.nick = nick;
    }

    // 개인정보 동의 여부 저장 : "Y" 또는 "N" (UserService.saveConsents 에서 호출)
    public void changePrivacyAgree(String privacyAgreeYn) {
        this.privacyAgreeYn = privacyAgreeYn;
    }
    // [12/2 추가] 이벤트·혜택 안내 동의 여부 저장 : "Y" 또는 "N" (UserService.saveConsents 에서 호출)
    public void changeNewsAgree(String newsAgreeYn) {
        this.newsAgreeYn = newsAgreeYn;
    }
}
