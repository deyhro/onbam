package com.onbam.backend.emotion.repository;

import com.onbam.backend.emotion.entity.EmotionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

// emotion_analyses(감정 분석 결과) 테이블 창구
public interface EmotionRepository extends JpaRepository<EmotionEntity, Long> {
}
