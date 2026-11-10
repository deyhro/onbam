package com.onbam.backend.emotion.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

/**
 * [감정 분석 결과] 테이블(emotion_analyses)과 짝이 되는 자바 클래스입니다.
 *
 * AI(KoELECTRA 모델)가 "사용자가 한 말 1개"를 분석한 결과가 DB에 한 줄로 저장됩니다.
 * 메시지 1개당 결과도 딱 1개입니다. (message_id 에 "중복 불가" 규칙이 걸려 있음)
 * 감정은 7가지이고, 감정 이름을 어떻게 쓸지는 AI 담당과 정하기로 되어 있습니다.
 */
@Entity   // "이 클래스는 DB 테이블과 연결됩니다"라는 표시
@Table(
        name = "emotion_analyses",   // 연결할 테이블 이름 (DB의 테이블 이름과 똑같아야 함)
        // "같은 메시지에 분석 결과가 2개 생기면 안 된다"는 규칙 (DB의 uk_emotion_message 와 같음)
        uniqueConstraints = @UniqueConstraint(name = "uk_emotion_message", columnNames = "message_id")
)
@Getter   // 값을 꺼내는 getXxx() 메서드를 자동으로 만들어 줌 (Lombok)
@NoArgsConstructor(access = AccessLevel.PROTECTED)  // JPA가 내부에서 쓰는 빈 생성자 (직접 쓰지 않음)
public class EmotionEntity {

    /** 감정 분석 번호 (기본 키). DB가 1, 2, 3... 순서대로 자동으로 붙여 줍니다. */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)  // MySQL의 AUTO_INCREMENT 방식
    @Column(name = "emotion_id")
    private Long emotionId;

    /** 누구의 분석 결과인지: 회원 번호 (users 테이블의 user_id). 반드시 있어야 합니다. */
    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** 분석한 메시지 번호 (chat_messages 테이블의 message_id). 반드시 있어야 하고, 중복될 수 없습니다. */
    @Column(name = "message_id", nullable = false)
    private Long messageId;

    /** 가장 확률이 높게 나온 감정 이름. 예: "슬픔" (실제 이름은 AI 담당과 확정). 최대 20글자. */
    @Column(name = "emotion_label", nullable = false, length = 20)
    private String emotionLabel;

    /**
     * 그 감정일 확률 (0 ~ 1 사이). 예: 0.8732
     * 소수 계산에 오차가 없도록 BigDecimal 을 씁니다.
     * precision = 5, scale = 4 는 "전체 5자리 중 소수점 아래 4자리"라는 뜻입니다. (DECIMAL(5,4))
     */
    @Column(name = "score", nullable = false, precision = 5, scale = 4)
    private BigDecimal score;

    /**
     * 7가지 감정 각각의 확률 전체. 예: {"기쁨":0.05,"슬픔":0.87,...}
     * DB에는 JSON 형식으로 저장되고, 자바에서는 일단 글자(String)로 다룹니다.
     * 주의: 실제 DB에서 NOT NULL 이라서 반드시 값이 있어야 합니다.
     */
    @JdbcTypeCode(SqlTypes.JSON)   // "이 글자는 JSON 형식으로 DB에 저장하라"는 표시
    @Column(name = "all_scores", nullable = false, columnDefinition = "json")
    private String allScores;

    /**
     * 분석에 쓴 모델 버전. 예: "koelectra-v1".
     * 주의: 이것도 실제 DB에서 NOT NULL 이라서 반드시 값이 있어야 합니다.
     */
    @Column(name = "model_version", nullable = false, length = 50)
    private String modelVersion;

    /**
     * 객체를 만드는 "빌더" 입니다. 사용 예:
     *   EmotionEntity.builder()
     *           .userId(1L).messageId(10L)
     *           .emotionLabel("슬픔").score(new BigDecimal("0.8732"))
     *           .allScores("{\"슬픔\":0.8732,\"기쁨\":0.05}")
     *           .modelVersion("koelectra-v1")
     *           .build();
     * 번호(emotionId)는 저장할 때 DB가 자동으로 붙여 줘서 받지 않습니다.
     */
    @Builder
    public EmotionEntity(Long userId, Long messageId, String emotionLabel,
                         BigDecimal score, String allScores, String modelVersion) {
        this.userId = userId;
        this.messageId = messageId;
        this.emotionLabel = emotionLabel;
        this.score = score;
        this.allScores = allScores;
        this.modelVersion = modelVersion;
    }
}
