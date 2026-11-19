package com.onbam.backend.sleep.repository;

import com.onbam.backend.sleep.entity.ActivityEntity;
import org.springframework.data.jpa.repository.JpaRepository;

// activities(회원이 만든 아침 활동 목록) 테이블 창구
public interface ActivityRepository extends JpaRepository<ActivityEntity, Long> {
}
