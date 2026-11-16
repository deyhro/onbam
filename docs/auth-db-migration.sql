-- 구글 소셜 로그인: users 테이블 UNIQUE 제약 변경
-- 기존: (email, nick, login_key) 복합 UNIQUE -> 같은 구글 계정이 중복 가입될 수 있음
-- 변경: (user_type, login_key) UNIQUE -> 같은 소셜 계정은 한 번만 가입
-- ※ 실행 전 기존 제약 이름을 확인하세요: SHOW INDEX FROM users;

ALTER TABLE users DROP INDEX UQ_users_1;
ALTER TABLE users ADD CONSTRAINT UQ_users_social UNIQUE (user_type, login_key);
