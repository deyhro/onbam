package com.onbam.backend.chat.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import com.onbam.backend.chat.entity.ChatSessionEntity;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** 마지막 사용자 발화 후 설정된 시간이 지난 대화만 찾아 요약합니다. */
@Component
@RequiredArgsConstructor
public class IdleChatScheduler {
    private static final Logger log = LoggerFactory.getLogger(IdleChatScheduler.class);
    private final ChatService chatService;
    private final JsonMapper jsonMapper;

    @Value("${onbam.ai.base-url:http://127.0.0.1:8000}")
    private String aiBaseUrl;

    @Scheduled(fixedDelayString = "${onbam.chat.scan-delay-ms:60000}")
    public void closeIdleSessions() {
        for (ChatSessionEntity session : chatService.expiredSessions()) {
            try {
                ChatService.SummarySnapshot snapshot = chatService.snapshotIfIdle(session.getChatId());
                if (snapshot == null) continue;
                String body = jsonMapper.writeValueAsString(Map.of(
                        "messages", snapshot.messages(),
                        "emotion_logs", snapshot.emotionLogs()));
                byte[] payload = body.getBytes(StandardCharsets.UTF_8);
                HttpURLConnection connection = (HttpURLConnection) URI.create(aiBaseUrl + "/chat/summarize")
                        .toURL().openConnection();
                connection.setRequestMethod("POST");
                connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                connection.setConnectTimeout(5_000);
                connection.setReadTimeout(45_000);
                connection.setDoOutput(true);
                connection.setFixedLengthStreamingMode(payload.length);
                JsonNode result;
                try {
                    try (var output = connection.getOutputStream()) {
                        output.write(payload);
                    }
                    if (connection.getResponseCode() != 200) {
                        throw new IllegalStateException("AI 요약 요청 실패: HTTP " + connection.getResponseCode());
                    }
                    try (var input = connection.getInputStream()) {
                        result = jsonMapper.readTree(input);
                    }
                } finally {
                    connection.disconnect();
                }
                chatService.finishIfStillIdle(snapshot, result);
            } catch (Exception error) {
                // 종료하지 않은 세션은 다음 주기에 재시도합니다.
                log.warn("대화 {} 요약 저장 실패: {}", session.getChatId(), error.toString());
            }
        }
    }

}
