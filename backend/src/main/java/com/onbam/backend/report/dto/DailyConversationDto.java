package com.onbam.backend.report.dto;

import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

// 일별 리포트 안의 "대화 1번" (종료된 chat_sessions 한 줄 = 이 DTO 하나)
// 하루에 대화를 여러 번 하면 이 DTO 가 여러 개 → DailyReportResponseDto.conversations 목록에 담김
//   { "bamtori": "DANBAM", "startedAt": "2026-11-24T01:30:00", "start": "fear", "end": "sad",
//     "startScores": { "happy": 3, ... }, "endScores": { "happy": 8, ... },
//     "recoveryAmount": 40, "summary": "...", "keywords": [],
//     "startStabilityScore": 45, "endStabilityScore": 52 }   ← [12/3 추가] 감정 완화 점수
@Getter
public class DailyConversationDto {
    public record EmotionTurn(String preview, Map<String, Integer> scores, Integer arousalScore,
                              Integer negativeArousalScore) {}

    private final String bamtori;                   // 대화한 밤토리 (chat_sessions.character_type) : DANBAM / TANBAM / KKULBAM / BYEOLBAM
    //                       리포트 날짜(11/23)와 실제 대화 날짜(11/24)가 다를 수 있음
    private final LocalDateTime startedAt;
    private final String start;                    // 대화 전 감정 = 그 대화 "첫" 감정 분석 결과 (영어 이름, 예: fear), 없으면 null
    private final String end;                       // 대화 후 감정 = 그 대화 "마지막" 감정 분석 결과 (영어 이름, 예: happy), 없으면 null
    private final Map<String, Integer> startScores; // 대화 전 감정 점수 6개 0~100 (육각형 그래프 점선), 없으면 null
    private final Map<String, Integer> endScores;   // 대화 후 감정 점수 6개 0~100 (육각형 그래프 실선), 없으면 null
    private final List<EmotionTurn> emotionTurns;
    private final Integer recoveryAmount;           // 회복 정도 0~100 (chat_sessions.recovery_score, AI 서버가 보내 준 값 그대로), 없으면 null
    private final String summary;                   // 대화 요약 (chat_sessions.summary), 없으면 null
    private final List<String> keywords;            // 대화 키워드 : DB 에 저장할 곳이 아직 없어서 항상 빈 목록 []
    // [12/3 추가] 프론트 리포트 '감정 완화' 차트용 (AI 서버가 대화 종료 때 계산해 준 값)
    private final Integer startStabilityScore;      // 시작 감정 완화 점수 0~100 (chat_sessions.start_stability_score), 없으면 null
    private final Integer endStabilityScore;        // 끝 감정 완화 점수 0~100 (chat_sessions.end_stability_score), 없으면 null

    // Service 가 한글 → 영어 변환, 점수 ×100 계산을 끝낸 값을 받아서 그대로 담음
    public DailyConversationDto(String bamtori, LocalDateTime startedAt, String start, String end,
                                Map<String, Integer> startScores, Map<String, Integer> endScores,
                                List<EmotionTurn> emotionTurns,
                                Integer recoveryAmount, String summary,
                                Integer startStabilityScore, Integer endStabilityScore) {
        this.bamtori = bamtori;
        this.startedAt = startedAt;
        this.start = start;
        this.end = end;
        this.startScores = startScores;
        this.endScores = endScores;
        this.emotionTurns = emotionTurns;
        this.recoveryAmount = recoveryAmount;
        this.summary = summary;
        this.keywords = List.of(); // 키워드 저장 칸이 생기면 그때 값을 받도록 바꿈
        this.startStabilityScore = startStabilityScore;
        this.endStabilityScore = endStabilityScore;
    }
}
