package com.onbam.backend.chat.repository;

import com.onbam.backend.chat.entity.ChatSessionEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

// chat_sessions(대화방) 테이블 창구
public interface ChatRepository extends JpaRepository<ChatSessionEntity, Long> {

    List<ChatSessionEntity> findByUserIdAndEndedAtIsNullOrderByStartedAtDescChatIdDesc(Long userId);

    List<ChatSessionEntity> findByEndedAtIsNullAndLastUserAtLessThanEqual(LocalDateTime cutoff);

    // ★ 추가 (리포트) : 이 회원의 "종료된" 대화 중, 시작 시각이 from 이상 ~ to 미만인 것
    //   @Query : 실행할 조회문(JPQL)을 직접 적음 (메서드 이름 규칙으로 쓰면 이름이 너무 길어져서)
    //   :userId, :from, :to 자리에 아래 @Param 값이 들어감
    //
    //   실제 SQL (대략) :
    //     SELECT * FROM chat_sessions
    //     WHERE user_id = ? AND ended_at IS NOT NULL
    //       AND started_at >= ? AND started_at < ?
    //     ORDER BY started_at ASC, chat_id ASC
    //
    //   ended_at IS NOT NULL : 리포트는 종료된 대화만 보여 줌 (11/26 결정)
    //   from ~ to : 정오 규칙 범위 (예: 11/23 리포트 → 11/23 12:00 이상 ~ 11/24 12:00 미만)
    //   정렬 : 대화 시작 순서 (시작 시각이 같으면 대화 번호순)
    @Query("select c from ChatSessionEntity c"
            + " where c.userId = :userId and c.endedAt is not null"
            + " and c.startedAt >= :from and c.startedAt < :to"
            + " order by c.startedAt asc, c.chatId asc")
    List<ChatSessionEntity> findEndedSessionsForReport(@Param("userId") Long userId,
                                                       @Param("from") LocalDateTime from,
                                                       @Param("to") LocalDateTime to);

    // [12/3 추가] 수면 모드를 켤 때 하룻밤 기록에 연결할 "잠들기 전 대화" 찾기 (SleepService.linkRecentChats 에서 사용)
    //   메서드 이름 규칙으로 조회문이 자동으로 만들어짐 :
    //     UserId                       → 이 회원의 대화만
    //     SleepIdIsNull                → 아직 하룻밤 기록과 연결 안 된 대화만 (이미 연결된 건 건드리지 않음)
    //     LastUserAtGreaterThanEqual   → 마지막으로 말한 시각이 from 이후인 대화만 (끝났든 진행 중이든 상관없음)
    //
    //   실제 SQL (대략) :
    //     SELECT * FROM chat_sessions
    //     WHERE user_id = ? AND sleep_id IS NULL AND last_user_at >= ?
    List<ChatSessionEntity> findByUserIdAndSleepIdIsNullAndLastUserAtGreaterThanEqual(Long userId, LocalDateTime from);
}
