package com.onbam.backend.chat.service;

import tools.jackson.databind.JsonNode;
import com.onbam.backend.chat.entity.ChatSessionEntity;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** 마지막 사용자 발화 후 설정된 시간이 지난 대화만 찾아 요약합니다. */
@Component
@RequiredArgsConstructor
public class IdleChatScheduler {
    private static final Logger log = LoggerFactory.getLogger(IdleChatScheduler.class);
    private final ChatService chatService;
    // [12/2 수정] AI 요약 요청 코드는 ChatSummaryClient 로 옮김 (사용자 종료와 같이 쓰려고, 동작은 그대로)
    private final ChatSummaryClient chatSummaryClient;

    @Scheduled(fixedDelayString = "${onbam.chat.scan-delay-ms:60000}")
    public void closeIdleSessions() {
        for (ChatSessionEntity session : chatService.expiredSessions()) {
            try {
                ChatService.SummarySnapshot snapshot = chatService.snapshotIfIdle(session.getChatId());
                if (snapshot == null) continue;
                JsonNode result = chatSummaryClient.summarize(snapshot);
                chatService.finishIfStillIdle(snapshot, result);
            } catch (Exception error) {
                // 종료하지 않은 세션은 다음 주기에 재시도합니다.
                log.warn("대화 {} 요약 저장 실패: {}", session.getChatId(), error.toString());
            }
        }
    }

}
