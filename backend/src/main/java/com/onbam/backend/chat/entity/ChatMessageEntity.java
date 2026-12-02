package com.onbam.backend.chat.entity;

import com.onbam.backend.global.crypto.EncryptedStringConverter;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * [대화 메시지] 테이블(chat_messages)과 짝이 되는 자바 클래스입니다.
 *
 * 대화방 안에서 오간 말 "한 마디"가 DB에 한 줄로 저장됩니다.
 * 사용자가 한 말도, AI가 한 말도 모두 이 테이블에 한 줄씩 쌓입니다.
 * 이 클래스의 객체 1개 = DB 테이블의 한 줄 입니다.
 */
@Entity   // "이 클래스는 DB 테이블과 연결됩니다"라는 표시
@Table(
        name = "chat_messages",   // 연결할 테이블 이름 (DB의 테이블 이름과 똑같아야 함)
        // 인덱스 = 책의 "찾아보기". 대화방별로 시간순 조회를 빠르게 하려고 DB에 만들어 둔 것과 같은 설정입니다.
        indexes = @Index(name = "idx_msg_chat_created", columnList = "chat_id, created_at")
)
@Getter   // 값을 꺼내는 getXxx() 메서드를 자동으로 만들어 줌 (Lombok)
@NoArgsConstructor(access = AccessLevel.PROTECTED)  // JPA가 내부에서 쓰는 빈 생성자 (직접 쓰지 않음)
public class ChatMessageEntity {

    /** 메시지 번호 (기본 키). DB가 1, 2, 3... 순서대로 자동으로 붙여 줍니다. */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)  // MySQL의 AUTO_INCREMENT 방식
    @Column(name = "message_id")
    private Long messageId;

    /** 누구의 대화인지: 회원 번호 (users 테이블의 user_id). 반드시 있어야 합니다(NOT NULL). */
    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** 어느 대화방의 메시지인지: 대화방 번호 (chat_sessions 테이블의 chat_id). 반드시 있어야 합니다. */
    @Column(name = "chat_id", nullable = false)
    private Long chatId;

    /** 보낸 사람. "USER"(사용자) 또는 "AI" 두 값만 쓰기로 했습니다. 최대 10글자. */
    @Column(name = "sender", nullable = false, length = 10)
    private String sender;

    /**
     * 대화 내용. 글이 길 수 있어서 DB 타입이 TEXT 입니다.
     * 음성으로 말한 경우에는 글자로 바꾼(STT) 결과가 들어갑니다.
     * [12/2 추가] @Convert : DB 에는 암호화해서 저장, 꺼낼 때 자동 복호화 (EncryptedStringConverter 참고)
     */
    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String content;

    /** 입력 방식. "VOICE"(음성) 또는 "TEXT"(글자). DB의 기본값은 TEXT 입니다. */
    @Column(name = "input_type", nullable = false, length = 10)
    private String inputType;

    /**
     * 사용자 발화의 챗봇용 감정분석 결과. 종료 때 요약과 회복량을 계산하는 데 씁니다.
     * [12/2 추가] 안에 사용자가 한 말 원문도 들어 있어서 content 와 똑같이 암호화해 저장합니다.
     */
    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "analysis_json", columnDefinition = "TEXT")
    private String analysisJson;

    /** 메시지가 만들어진 시각. 저장할 때 자동으로 채워집니다 (아래 onCreate 참고). */
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /**
     * 객체를 만드는 "빌더" 입니다. 사용 예:
     *   ChatMessageEntity.builder()
     *           .userId(1L).chatId(3L)
     *           .sender("USER").content("오늘 힘들었어").inputType("TEXT")
     *           .build();
     * 번호(messageId)와 시각(createdAt)은 저장할 때 자동으로 채워져서 받지 않습니다.
     */
    @Builder
    public ChatMessageEntity(Long userId, Long chatId, String sender, String content, String inputType) {
        this.userId = userId;
        this.chatId = chatId;
        this.sender = sender;
        this.content = content;
        // 입력 방식을 안 알려주면 DB 기본값과 같은 TEXT 로 처리합니다.
        this.inputType = (inputType == null) ? "TEXT" : inputType;
    }

    public void setAnalysisJson(String analysisJson) {
        this.analysisJson = analysisJson;
    }

    /**
     * DB에 처음 저장되기 직전에 자동으로 실행되어, 생성 시각을 "지금"으로 채웁니다.
     * (DB에도 기본값이 있지만, 자바에서 저장할 때 null 을 보내면 오류가 나므로 여기서 채웁니다.)
     */
    @PrePersist
    void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }
}
