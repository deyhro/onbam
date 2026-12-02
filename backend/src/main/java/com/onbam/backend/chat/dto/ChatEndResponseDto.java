package com.onbam.backend.chat.dto;

/**
 * [12/2 추가] 사용자 종료(POST /api/chat/end) 응답.
 *   - 끝냄 : { "chatId": 18, "ended": true }
 *   - 열린 대화가 없음 : { "chatId": null, "ended": false }
 *   - 요약을 기다리는 사이 새 말이 들어와서 안 끝냄 : { "chatId": 18, "ended": false }
 */
public record ChatEndResponseDto(Long chatId, boolean ended) {}
