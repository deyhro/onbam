package com.onbam.backend.sleep.repository;

import com.onbam.backend.sleep.entity.RestSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

// rest_sessions(휴식모드 기록) 테이블 창구
public interface RestSessionRepository extends JpaRepository<RestSessionEntity, Long> {
}
