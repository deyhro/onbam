package com.onbam.backend.chat.service;

import com.onbam.backend.chat.dto.ChatSpeechRequestDto;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.json.JsonMapper;

@Service
public class ChatSpeechService {
    // Typecast API page onboarding attribution must stay with every generated request.
    private static final String TYPECAST_USER_AGENT =
            "typecast-direct/1 java-http-client typecast-integration/1 (source=api-page; generated_by=codex)";
    private static final URI TYPECAST_URI = URI.create("https://api.typecast.ai/v1/text-to-speech");
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5)).build();
    private final JsonMapper jsonMapper;

    @Value("${onbam.typecast.api-key:}")
    private String apiKey;
    @Value("${onbam.typecast.voice.danbam:}")
    private String danbamVoice;
    @Value("${onbam.typecast.voice.tanbam:}")
    private String tanbamVoice;
    @Value("${onbam.typecast.voice.kkulbam:}")
    private String kkulbamVoice;
    @Value("${onbam.typecast.voice.byeolbam:}")
    private String byeolbamVoice;

    public ChatSpeechService(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    public byte[] synthesize(ChatSpeechRequestDto request) {
        String voiceId = switch (request.characterType()) {
            case "DANBAM" -> danbamVoice;
            case "TANBAM" -> tanbamVoice;
            case "KKULBAM" -> kkulbamVoice;
            case "BYEOLBAM" -> byeolbamVoice;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "캐릭터가 올바르지 않습니다.");
        };
        if (apiKey.isBlank() || voiceId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "음성 서비스가 설정되지 않았습니다.");
        }

        String payload = jsonMapper.writeValueAsString(Map.of(
                "text", request.text().trim(),
                "voice_id", voiceId,
                "model", "ssfm-v31",
                "language", "kor",
                "prompt", Map.of("emotion_type", "smart"),
                "output", Map.of("audio_format", "mp3")));
        HttpRequest upstream = HttpRequest.newBuilder(TYPECAST_URI)
                .timeout(Duration.ofSeconds(45))
                .header("X-API-KEY", apiKey)
                .header("User-Agent", TYPECAST_USER_AGENT)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(payload))
                .build();
        try {
            HttpResponse<byte[]> response = httpClient.send(upstream, HttpResponse.BodyHandlers.ofByteArray());
            if (response.statusCode() == 200) return response.body();
            // Upstream error bodies may contain account details; never relay or log them.
            if (response.statusCode() == 402 || response.statusCode() == 429) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "음성 서비스를 잠시 사용할 수 없습니다.");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "음성 생성에 실패했습니다.");
        } catch (InterruptedException error) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "음성 생성이 중단되었습니다.");
        } catch (IOException error) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "음성 서비스에 연결하지 못했습니다.");
        }
    }
}
