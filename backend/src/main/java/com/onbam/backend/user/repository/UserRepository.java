package com.onbam.backend.user.repository;

import com.onbam.backend.user.entity.UserEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;


public interface UserRepository extends JpaRepository<UserEntity, Long> {

    // 소셜 로그인 회원 조회 (가입 유형 + 소셜 고유번호)
    Optional<UserEntity> findByUserTypeAndLoginKey(String userType, String loginKey);
}
