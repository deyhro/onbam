package com.onbam.backend.sleep.repository;

import com.onbam.backend.sleep.entity.ActivityLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;

// activity_logs(아침 활동 기록) 테이블 창구
public interface ActivityLogRepository extends JpaRepository<ActivityLogEntity, Long> {
}
