-- 사용자 발화 시각으로 열린 대화의 만료 여부를 판단합니다.
ALTER TABLE chat_sessions ADD COLUMN last_user_at DATETIME NULL;

-- 이미 열려 있는 세션이 있다면 기존 USER 메시지 시각으로 채웁니다.
UPDATE chat_sessions AS c
SET last_user_at = (
    SELECT MAX(m.created_at)
    FROM chat_messages AS m
    WHERE m.chat_id = c.chat_id AND m.sender = 'USER'
)
WHERE c.ended_at IS NULL AND c.last_user_at IS NULL;

-- 열린 세션 중 마지막 사용자 발화가 기준 시각을 지난 것만 조회합니다.
CREATE INDEX idx_chat_end_last_user ON chat_sessions (ended_at, last_user_at);
