package com.onbam.backend.user.repository;

import com.onbam.backend.user.entity.UserSettingEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

// JpaRepository<다룰 Entity, PK 타입>
// save(), findById() 같은 기본 기능은 상속만 해도 자동으로 생김
public interface UserSettingRepository extends JpaRepository<UserSettingEntity, Long> {

    // 회원 번호로 설정 찾기
    // 메서드 이름 해석: findBy + User(필드) + _ + UserId(그 안의 필드)
    // → SELECT * FROM user_settings WHERE user_id = ?
    Optional<UserSettingEntity> findByUser_UserId(Long userId);

    // 이 회원의 설정이 이미 있는지 확인 (있으면 true)
    // → 한 회원에 설정이 2개 생기는 것을 막는 데 사용
    boolean existsByUser_UserId(Long userId);
}
