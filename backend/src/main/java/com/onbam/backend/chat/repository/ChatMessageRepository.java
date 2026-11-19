package com.onbam.backend.chat.repository;

import com.onbam.backend.chat.entity.ChatMessageEntity;
import org.springframework.data.jpa.repository.JpaRepository;

// chat_messages(대화 메시지) 테이블 창구
// Repository 하나는 Entity 하나만 다룰 수 있어서 대화방과 메시지를 따로 만듦
public interface ChatMessageRepository extends JpaRepository<ChatMessageEntity, Long> {
}
