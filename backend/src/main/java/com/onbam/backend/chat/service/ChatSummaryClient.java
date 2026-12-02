package com.onbam.backend.chat.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * [12/2 추가] AI 서버에 "대화 요약"을 요청하는 클래스입니다.
 *   - 예전에는 IdleChatScheduler(33분 자동 종료) 안에 있던 코드를 그대로 옮겨 왔습니다.
 *   - 자동 종료(IdleChatScheduler)와 사용자 종료(ChatController 의 POST /api/chat/end)가 같이 씁니다.
 *   - 보내는 것 : 대화 내용(messages) + 감정분석 기록(emotion_logs) → POST {AI 서버}/chat/summarize
 *   - 받는 것 : summary, start/end_stability_score, recovery_amount, recovery_status (JSON)
 * @Component : 스프링이 한 번 만들어 두고 필요한 곳에 넣어 줌
 */
@Component
@RequiredArgsConstructor
public class ChatSummaryClient {
    private final JsonMapper jsonMapper;

    // AI 서버 주소 (설정이 없으면 이 컴퓨터의 8000번)
    @Value("${onbam.ai.base-url:http://127.0.0.1:8000}")
    private String aiBaseUrl;

    /**
     * 요약 요청을 보내고 AI 서버의 응답(JSON)을 돌려줍니다.
     * DB 트랜잭션 밖에서 불러야 합니다 (AI 응답을 기다리는 몇 초 동안 DB 를 잡고 있지 않게).
     * @throws IOException 연결 실패 등 (부르는 쪽에서 처리)
     */
    public JsonNode summarize(ChatService.SummarySnapshot snapshot) throws IOException {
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
        try {
            try (var output = connection.getOutputStream()) {
                output.write(payload);
            }
            if (connection.getResponseCode() != 200) {
                throw new IllegalStateException("AI 요약 요청 실패: HTTP " + connection.getResponseCode());
            }
            try (var input = connection.getInputStream()) {
                return jsonMapper.readTree(input);
            }
        } finally {
            connection.disconnect();
        }
    }
}
