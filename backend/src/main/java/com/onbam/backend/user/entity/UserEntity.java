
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
// 같은 소셜 계정(가입 유형 + 소셜 고유번호)은 한 번만 가입 가능하도록 UNIQUE 설정
// ※ DB 테이블의 UNIQUE 제약도 이 기준으로 맞춰야 함 (docs/auth-db-migration.sql 참고)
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
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class UserEntity {

    // 소셜 로그인으로 신규 가입할 때 사용
    // 역할/상태/동의 값은 임시 기본값 (테이블 명세서에 맞춰 조정 필요)
    public static UserEntity createSocialUser(String email, String nick, String loginKey, String userType) {
        UserEntity user = new UserEntity();
        user.email = email;
        user.nick = nick;
        user.loginKey = loginKey;
        user.userType = userType;
        user.userRole = "USER";
        user.userStatus = "ACTIVE";
        user.privacyAgreeYn = "N";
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
    // VARCHAR(50), NOT NULL
    @Column(name = "email", nullable = false, length = 50)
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
    @Column(name = "privacy_agree_yn", nullable = false, length = 1)
    private String privacyAgreeYn;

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

}
