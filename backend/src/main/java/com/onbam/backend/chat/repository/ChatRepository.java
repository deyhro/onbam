package com.onbam.backend.chat.repository;

import com.onbam.backend.chat.entity.ChatSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;

// chat_sessions(대화방) 테이블 창구
public interface ChatRepository extends JpaRepository<ChatSessionEntity, Long> {
}
