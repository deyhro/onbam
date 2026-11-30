package com.onbam.backend.chat.dto;

import java.util.List;

/** 최근 메시지부터 페이지 단위로 가져오되, 응답 내부는 오래된 순서로 정렬합니다. */
public record ChatHistoryResponseDto(
        List<ChatHistoryMessageDto> messages,
        Long nextCursor,
        boolean hasMore
) {}
