package com.onbam.backend.chat.repository;

import com.onbam.backend.chat.entity.ChatMessageEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Pageable;

// chat_messages(대화 메시지) 테이블 창구
// Repository 하나는 Entity 하나만 다룰 수 있어서 대화방과 메시지를 따로 만듦
public interface ChatMessageRepository extends JpaRepository<ChatMessageEntity, Long> {

    List<ChatMessageEntity> findByUserIdAndMessageIdLessThanOrderByMessageIdDesc(
            Long userId, Long beforeId, Pageable pageable);

    Optional<ChatMessageEntity> findTopByChatIdOrderByCreatedAtDescMessageIdDesc(Long chatId);

    List<ChatMessageEntity> findByChatIdOrderByCreatedAtAscMessageIdAsc(Long chatId);

    // ★ 추가 (리포트) : 여러 대화(chatIds)의 메시지를 한 번에, 보낸 시각 순서로
    //   메서드 이름 조각 :
    //     findBy ChatId In        → chat_id 가 목록 안에 있는 것 (WHERE chat_id IN (1, 2, 3))
    //     OrderBy CreatedAt Asc   → 보낸 시각이 빠른 순
    //            MessageId Asc    → 시각이 같으면 메시지 번호순
    //   실제 SQL : SELECT * FROM chat_messages WHERE chat_id IN (?, ?, ...) ORDER BY created_at, message_id
    //   (인덱스 idx_msg_chat_created(chat_id, created_at) 를 사용)
    //   Service 에서 대화별로 나눈 뒤, 대화마다 "첫·마지막 감정"을 찾는 데 씀
    List<ChatMessageEntity> findByChatIdInOrderByCreatedAtAscMessageIdAsc(List<Long> chatIds);
}
