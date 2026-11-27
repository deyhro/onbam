package com.onbam.backend.emotion.repository;

import com.onbam.backend.emotion.entity.EmotionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

// emotion_analyses(감정 분석 결과) 테이블 창구
public interface EmotionRepository extends JpaRepository<EmotionEntity, Long> {

    // ★ 추가 (리포트) : 여러 메시지(messageIds)의 감정 분석 결과를 한 번에
    //   findBy MessageId In → message_id 가 목록 안에 있는 것
    //   실제 SQL : SELECT * FROM emotion_analyses WHERE message_id IN (?, ?, ...)
    //   (message_id 는 UNIQUE 인덱스 uk_emotion_message 라서 빠름, 메시지 1개당 감정 최대 1건)
    //   AI 메시지처럼 감정 분석이 없는 메시지는 결과에 안 나옴
    List<EmotionEntity> findByMessageIdIn(List<Long> messageIds);
}