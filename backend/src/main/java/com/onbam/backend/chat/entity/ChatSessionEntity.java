package com.onbam.backend.chat.entity;

import com.onbam.backend.global.crypto.EncryptedStringConverter;
import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import lombok.AccessLevel;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * [대화방] 테이블(chat_sessions)과 1:1로 짝이 되는 자바 클래스입니다.
 *
 * 쉽게 말해 "AI와 대화를 1번 시작해서 끝낼 때까지"가 DB에 한 줄(row)로 저장됩니다.
 * 이 클래스의 객체 1개 = DB 테이블의 한 줄 입니다.
 */
@Entity                                   // "이 클래스는 DB 테이블과 연결됩니다"라는 표시
@Table(name = "chat_sessions")            // 연결할 테이블 이름 (DB의 테이블 이름과 똑같아야 함)
@Getter                                   // 값을 꺼내는 getXxx() 메서드를 자동으로 만들어 줌 (Lombok)
@NoArgsConstructor(access = AccessLevel.PROTECTED) // JPA가 내부에서 쓰는 빈 생성자 (직접 쓰지 않음)
public class ChatSessionEntity {

    /** 대화방 번호 (기본 키). DB가 1, 2, 3... 순서대로 자동으로 붙여 줍니다. */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY) // MySQL의 AUTO_INCREMENT와 같은 방식
    @Column(name = "chat_id")
    private Long chatId;

    /** 누구의 대화방인지: 회원 번호 (users 테이블의 user_id). 반드시 있어야 합니다(NOT NULL). */
    @Column(name = "user_id", nullable = false)
    private Long userId;

    /**
     * 하룻밤 기록 번호 (sleep_records 테이블의 sleep_id).
     * DB에서 NULL을 허용하므로 값이 없어도 저장할 수 있습니다.
     */
    @Column(name = "sleep_id")
    private Long sleepId;

    /**
     * 대화 당시의 밤토리 캐릭터 (DANBAM / TANBAM / KKULBAM / BYEOLBAM).
     * 나중에 설정에서 캐릭터를 바꿔도, 지난 대화는 그때의 캐릭터로 남기려고 따로 저장합니다.
     */
    @Column(name = "character_type", nullable = false, length = 20)
    private String characterType;

    /** 대화 시작 시각. 저장할 때 자동으로 "지금"이 들어갑니다 (아래 onCreate 참고). */
    @Column(name = "started_at", nullable = false)
    private LocalDateTime startedAt;

    /** 마지막으로 접수한 사용자 발화 시각. AI 응답 성공 여부와 무관하게 갱신합니다. */
    @Column(name = "last_user_at")
    private LocalDateTime lastUserAt;

    public void touchUser(LocalDateTime occurredAt) {
        this.lastUserAt = occurredAt;
    }

    /**
     * [12/2 추가] 이 대화방의 밤토리를 "마지막으로 대화한 밤토리"로 바꿉니다. (안 B)
     * 메시지를 저장할 때마다 호출 → 대화 중에 밤토리를 바꿔도 대화방에는 마지막 밤토리가 남습니다.
     * 이 대화방 줄만 바뀌고, 다른 대화방의 밤토리는 그대로입니다.
     * @Transactional 안에서 값만 바꾸면 JPA 가 알아서 UPDATE 해 줍니다 (변경 감지).
     */
    public void updateCharacterType(String characterType) {
        this.characterType = characterType;
    }
        /**
     * [12/3 추가] 이 대화방을 하룻밤 기록(sleep_records)과 연결합니다. → chat_sessions.sleep_id 가 채워짐
     * 부르는 곳 2군데 :
     *  - SleepService.linkRecentChats : 수면 모드를 켤 때, 마지막으로 말한 지 33분(자동 종료 설정) 안인 대화
     *    (텍스트 대화를 닫고 수면 모드를 켠 경우 · 음성 대화에서 바로 수면 모드로 간 경우 모두)
     *  - ChatService.endReasonWithSleep : 수면 모드 중에 끝난 대화 (REST_MODE)
     * 잠들기 전 대화가 아니면 연결하지 않음 → sleep_id 는 NULL 그대로
     */
    
    public void linkSleep(Long sleepId) {
        this.sleepId = sleepId;
    }
    /**
     * 대화 종료 시각.
     * 대화 중에는 NULL이고, 마지막 발화 후 33분이 지나면 채웁니다.
     */
    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    /**
     * 종료 사유. 아래 3가지 중 하나를 쓰기로 했습니다.
     *  - USER_END : 사용자가 직접 끝냄
     *  - REST_MODE: 휴식 모드로 넘어가며 끝남
     *  - IDLE     : 오래 말이 없어서 끝남
     * 대화 중에는 NULL이고, 33분 무응답으로 끝나면 IDLE입니다.
     */
    @Column(name = "end_reason", length = 20)
    private String endReason;

        /**
     * 대화 요약 (대화 시작 ~ 종료까지 1번 요약한 글).
     * AI 서버가 대화가 끝난 뒤 보내 주는 값을 저장합니다.
     * 대화 중에는 아직 요약이 없으므로 NULL 입니다.
     * columnDefinition = "TEXT" : DB 컬럼이 TEXT(긴 글) 라고 알려 줌 (content 컬럼과 같은 방식)
     * [12/2 추가] @Convert : DB 에는 암호화해서 저장, 꺼낼 때 자동 복호화 (EncryptedStringConverter 참고)
     */
    @Convert(converter = EncryptedStringConverter.class)
    @Column(name = "summary", columnDefinition = "TEXT")
    private String summary;

    /**
     * 회복 정도 (-100 ~ 100 정수). 악화되면 음수입니다.
     * 대화 전 감정에서 대화 후 얼마나 회복됐는지를 AI 서버가 계산해 보내 주는 값을 그대로 저장합니다.
     * DB 자료형 TINYINT 와 짝이 되는 Java 자료형은 byte 입니다.
     * byte(소문자)가 아니라 Byte(대문자)를 쓴 이유 : 대화 중에는 값이 없어서 NULL 을 담아야 하기 때문
     *   (byte 는 NULL 을 담을 수 없고, Byte 는 담을 수 있음)
     */
    @Column(name = "recovery_score")
    private Byte recoveryScore;

    @Column(name = "start_stability_score")
    private Byte startStabilityScore;

    @Column(name = "end_stability_score")
    private Byte endStabilityScore;

    @Column(name = "recovery_status", length = 20)
    private String recoveryStatus;

    /**
     * 마지막 발화 후 33분이 지나면 요약 결과와 종료 시각을 함께 기록합니다.
     * [12/2 수정] 종료 사유(endReason)를 받도록 바꿈 (예전엔 "IDLE" 고정)
     *   - 수면모드가 켜져 있으면 "REST_MODE", 아니면 "IDLE" (ChatService.finishIfStillIdle 에서 정함)
     */
    public void finish(LocalDateTime endedAt, String endReason, String summary, int startScore, int endScore,
                       int recoveryAmount, String recoveryStatus) {
        this.endedAt = endedAt;
        this.endReason = endReason;
        this.summary = summary;
        this.startStabilityScore = (byte) startScore;
        this.endStabilityScore = (byte) endScore;
        this.recoveryScore = (byte) recoveryAmount;
        this.recoveryStatus = recoveryStatus;
    }

    /**
     * 객체를 만드는 "빌더" 입니다. 사용 예:
     *   ChatSessionEntity.builder()
     *           .userId(1L).sleepId(5L).characterType("DANBAM")
     *           .endedAt(LocalDateTime.now()).endReason("USER_END")
     *           .build();
     * 번호(chatId)와 시작 시각(startedAt)은 저장할 때 자동으로 채워져서 받지 않습니다.
     */
    @Builder
    public ChatSessionEntity(Long userId, Long sleepId, String characterType,
                             LocalDateTime endedAt, String endReason) {
        this.userId = userId;
        this.sleepId = sleepId;
        this.characterType = characterType;
        this.endedAt = endedAt;
        this.endReason = endReason;
    }

    /** DB에 처음 저장되기 직전에 자동으로 실행되어, 시작 시각을 "지금"으로 채웁니다. */
    @PrePersist
    void onCreate() {
        if (this.startedAt == null) {
            this.startedAt = LocalDateTime.now();
        }
    }
}
