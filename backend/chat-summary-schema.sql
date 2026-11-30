-- 2026-11-30 실제 DB 확인: ended_at, end_reason, recovery_score는 이미 NULL 허용입니다.
-- AI 종료 요약의 다섯 반환값 중 기존 summary/recovery_score 외 세 값을 저장합니다.
ALTER TABLE chat_sessions ADD COLUMN start_stability_score TINYINT NULL;
ALTER TABLE chat_sessions ADD COLUMN end_stability_score TINYINT NULL;
ALTER TABLE chat_sessions ADD COLUMN recovery_status VARCHAR(20) NULL;

-- 각 사용자 발화의 분석 결과를 보관해, 종료 시 AI 요약 API에 다시 전달합니다.
ALTER TABLE chat_messages
    ADD COLUMN analysis_json TEXT NULL;
