package com.onbam.backend.user.repository;

import com.onbam.backend.user.entity.UserEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface UserRepository extends JpaRepository<UserEntity, Long> {

   // 소셜 로그인 회원 조회 (가입 유형 + 소셜 고유번호)
   // DB의 UNIQUE가 (user_type, login_key) 조합이라, 두 값을 함께 조회해야 항상 0건 또는 1건이 나옴
   Optional<UserEntity> findByUserTypeAndLoginKey(String userType, String loginKey);

   // 회원 줄을 "잠그면서" 조회 (실행되는 SQL : SELECT ... FROM users WHERE user_id = ? FOR UPDATE)
   // 같은 회원의 요청이 동시에 오면, 먼저 온 요청이 끝날 때까지(트랜잭션 종료) 뒤의 요청은 여기서 기다림
   // → 루틴 저장이 한 번에 하나씩 차례대로 실행되어 중복 INSERT(500)가 생기지 않음
   // ※ @Transactional 메서드 안에서만 써야 함 (트랜잭션이 끝날 때 잠금이 풀림)
   // @Lock(PESSIMISTIC_WRITE) : 다른 트랜잭션이 이 줄을 잠그지 못하게 막는 잠금 (FOR UPDATE)
   // @Query : 실행할 조회문(JPQL) 직접 지정, :userId 자리에 @Param("userId") 값이 들어감
   @Lock(LockModeType.PESSIMISTIC_WRITE)
   @Query("select u from UserEntity u where u.userId = :userId")
   Optional<UserEntity> findByIdForUpdate(@Param("userId") Long userId);
}
