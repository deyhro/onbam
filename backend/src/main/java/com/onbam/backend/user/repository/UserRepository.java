package com.onbam.backend.user.repository;

import com.onbam.backend.user.entity.UserEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface UserRepository extends JpaRepository<UserEntity, Long> {

   // 소셜 로그인 회원 조회 (가입 유형 + 소셜 고유번호)
   // DB의 UNIQUE가 (user_type, login_key) 조합이라, 두 값을 함께 조회해야 항상 0건 또는 1건이 나옴
   Optional<UserEntity> findByUserTypeAndLoginKey(String userType, String loginKey);
}
