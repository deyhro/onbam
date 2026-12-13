-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: project-db-campus.smhrd.com    Database: cd_26KDT_HL1_p3_4
-- ------------------------------------------------------
-- Server version	8.0.26

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `chat_messages`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_messages` (
  `message_id` bigint NOT NULL AUTO_INCREMENT COMMENT '메시지 번호',
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `chat_id` bigint NOT NULL COMMENT '대화방 번호',
  `sender` varchar(10) NOT NULL COMMENT '보낸 사람',
  `content` text NOT NULL COMMENT '대화 내용',
  `input_type` varchar(10) NOT NULL DEFAULT 'TEXT' COMMENT '입력 방식',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '생성 시각',
  `analysis_json` text COMMENT '감정 분석 원본 (사용자 메시지만, 대화 요약용)',
  PRIMARY KEY (`message_id`),
  KEY `idx_msg_chat_created` (`chat_id`,`created_at`),
  KEY `idx_msg_user_created` (`user_id`,`created_at`),
  CONSTRAINT `fk_msg_chat` FOREIGN KEY (`chat_id`) REFERENCES `chat_sessions` (`chat_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `fk_msg_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `CK_chat_messages_input_type` CHECK ((`input_type` in (_utf8mb4'VOICE',_utf8mb4'TEXT'))),
  CONSTRAINT `CK_chat_messages_sender` CHECK ((`sender` in (_utf8mb4'USER',_utf8mb4'AI')))
) ENGINE=InnoDB AUTO_INCREMENT=1060 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='대화 메시지';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `chat_sessions`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chat_sessions` (
  `chat_id` bigint NOT NULL AUTO_INCREMENT COMMENT '대화방 번호',
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `sleep_id` bigint DEFAULT NULL COMMENT '하룻밤 기록 번호',
  `character_type` varchar(20) NOT NULL COMMENT '대화 당시 밤토리',
  `started_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '대화 시작 시각',
  `ended_at` datetime DEFAULT NULL COMMENT '대화 종료 시각',
  `end_reason` varchar(20) DEFAULT NULL COMMENT '종료 사유',
  `summary` text COMMENT '대화 요약',
  `recovery_score` tinyint DEFAULT NULL COMMENT '회복 정도',
  `start_stability_score` tinyint DEFAULT NULL COMMENT '대화 시작 안정도 (0~100)',
  `end_stability_score` tinyint DEFAULT NULL COMMENT '대화 종료 안정도 (0~100)',
  `recovery_status` varchar(20) DEFAULT NULL COMMENT '회복 상태 (IMPROVED / WORSENED / STEADY)',
  `last_user_at` datetime DEFAULT NULL COMMENT '마지막 사용자 발화 시각',
  PRIMARY KEY (`chat_id`),
  KEY `fk_chat_sleep` (`sleep_id`),
  KEY `FK_chat_sessions_user_id_users_user_id` (`user_id`),
  KEY `idx_chat_end_last_user` (`ended_at`,`last_user_at`),
  CONSTRAINT `FK_chat_sessions_user_id_users_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `fk_chat_sleep` FOREIGN KEY (`sleep_id`) REFERENCES `sleep_records` (`sleep_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `CK_chat_sessions_end_reason` CHECK ((`end_reason` in (_utf8mb4'USER_END',_utf8mb4'REST_MODE',_utf8mb4'IDLE')))
) ENGINE=InnoDB AUTO_INCREMENT=133 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='대화방';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `choose_routine_list`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `choose_routine_list` (
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `routine_no` bigint NOT NULL COMMENT '루틴 번호',
  `routine_order` smallint NOT NULL COMMENT '출력 순서',
  PRIMARY KEY (`user_id`,`routine_no`),
  KEY `FK_choose_routine_list_routine_no` (`routine_no`),
  CONSTRAINT `FK_choose_routine_list_routine_no` FOREIGN KEY (`routine_no`) REFERENCES `routine_list` (`routine_no`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `FK_choose_routine_list_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='사용자 선택 루틴';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `emotion_analyses`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `emotion_analyses` (
  `emotion_id` bigint NOT NULL AUTO_INCREMENT COMMENT '감정 분석 번호',
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `message_id` bigint NOT NULL COMMENT '메시지 번호',
  `emotion_label` varchar(20) NOT NULL COMMENT '감정 종류',
  `score` decimal(5,4) NOT NULL COMMENT '감정 확률',
  `all_scores` json NOT NULL COMMENT '전체 감정 확률',
  `model_version` varchar(50) NOT NULL COMMENT '모델 버전',
  PRIMARY KEY (`emotion_id`),
  UNIQUE KEY `uk_emotion_message` (`message_id`),
  KEY `fk_emotion_user` (`user_id`),
  CONSTRAINT `fk_emotion_msg` FOREIGN KEY (`message_id`) REFERENCES `chat_messages` (`message_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `fk_emotion_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=533 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='감정 분석 결과';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `morning_checkins`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `morning_checkins` (
  `checkin_id` bigint NOT NULL AUTO_INCREMENT COMMENT '체크 번호',
  `sleep_id` bigint NOT NULL COMMENT '하룻밤 기록 번호',
  `satisfaction` tinyint NOT NULL COMMENT '수면 만족도',
  `checked_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '체크 시각',
  PRIMARY KEY (`checkin_id`),
  UNIQUE KEY `uk_checkin_sleep` (`sleep_id`),
  CONSTRAINT `fk_checkin_sleep` FOREIGN KEY (`sleep_id`) REFERENCES `sleep_records` (`sleep_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `CK_morning_checkins_satisfaction` CHECK ((`satisfaction` between 0 and 100))
) ENGINE=InnoDB AUTO_INCREMENT=24 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='아침 체크인';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `rest_sessions`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `rest_sessions` (
  `rest_id` bigint NOT NULL AUTO_INCREMENT COMMENT '휴식 기록 번호',
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `sleep_id` bigint NOT NULL COMMENT '하룻밤 기록 번호',
  `noise_type` varchar(20) DEFAULT NULL COMMENT '수면 사운드 (끄기면 NULL)',
  `started_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '휴식 시작 시각',
  `ended_at` datetime DEFAULT NULL COMMENT '휴식 종료 시각',
  PRIMARY KEY (`rest_id`),
  KEY `idx_rest_sleep` (`sleep_id`),
  KEY `fk_rest_user` (`user_id`),
  CONSTRAINT `fk_rest_sleep` FOREIGN KEY (`sleep_id`) REFERENCES `sleep_records` (`sleep_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `fk_rest_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `CK_rest_sessions_noise_type` CHECK ((`noise_type` in (_utf8mb4'S001',_utf8mb4'S002',_utf8mb4'S003',_utf8mb4'S004',_utf8mb4'S005',_utf8mb4'S006')))
) ENGINE=InnoDB AUTO_INCREMENT=52 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='휴식모드 기록';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `routine_completion`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `routine_completion` (
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `routine_no` bigint NOT NULL COMMENT '루틴 번호',
  `completed_date` date DEFAULT NULL COMMENT '마지막 완료 날짜',
  PRIMARY KEY (`user_id`,`routine_no`),
  KEY `FK_routine_completion_routine_no` (`routine_no`),
  CONSTRAINT `FK_routine_completion_routine_no` FOREIGN KEY (`routine_no`) REFERENCES `routine_list` (`routine_no`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `FK_routine_completion_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='루틴 완료 상태';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `routine_daily_log`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `routine_daily_log` (
  `log_id` bigint NOT NULL AUTO_INCREMENT COMMENT '기록 번호',
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `routine_date` date NOT NULL COMMENT '루틴 하루 (앱이 계산한 날짜, 기상 1시간 전에 바뀜)',
  `routine_type` varchar(10) NOT NULL COMMENT '루틴 종류 (NIGHT 취침 전 / MORNING 기상 후)',
  `routine_no` bigint DEFAULT NULL COMMENT '루틴 번호 (직접 추가 루틴을 지우면 NULL)',
  `routine_name` varchar(50) NOT NULL COMMENT '그날 루틴 이름 (복사본)',
  `routine_emoji` varchar(16) DEFAULT NULL COMMENT '그날 루틴 이모지 (복사본, 추천 루틴은 NULL)',
  `routine_order` smallint NOT NULL COMMENT '그날 출력 순서',
  `done_yn` char(1) NOT NULL DEFAULT 'N' COMMENT '실천 여부',
  PRIMARY KEY (`log_id`),
  UNIQUE KEY `UQ_routine_daily_log` (`user_id`,`routine_date`,`routine_no`),
  KEY `FK_routine_daily_log_routine_no` (`routine_no`),
  CONSTRAINT `FK_routine_daily_log_routine_no` FOREIGN KEY (`routine_no`) REFERENCES `routine_list` (`routine_no`) ON DELETE SET NULL ON UPDATE RESTRICT,
  CONSTRAINT `FK_routine_daily_log_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `CK_routine_daily_log_done_yn` CHECK ((`done_yn` in (_utf8mb4'Y',_utf8mb4'N'))),
  CONSTRAINT `CK_routine_daily_log_routine_type` CHECK ((`routine_type` in (_utf8mb4'NIGHT',_utf8mb4'MORNING')))
) ENGINE=InnoDB AUTO_INCREMENT=112 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='날짜별 루틴 기록';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `routine_list`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `routine_list` (
  `routine_no` bigint NOT NULL AUTO_INCREMENT COMMENT '루틴 번호',
  `routine_name` varchar(50) NOT NULL COMMENT '루틴 이름',
  `routine_desc` varchar(255) DEFAULT NULL COMMENT '루틴 설명',
  `routine_emoji` varchar(16) DEFAULT NULL COMMENT '루틴 이모지 (직접 추가 루틴만, 추천 루틴은 NULL)',
  `routine_type` varchar(10) NOT NULL COMMENT '루틴 종류 (NIGHT 취침 전 / MORNING 기상 후)',
  `routine_add` char(1) NOT NULL DEFAULT 'N' COMMENT '직접 추가 여부',
  `user_id` bigint DEFAULT NULL COMMENT '루틴 생성 회원 (추천 루틴은 NULL)',
  PRIMARY KEY (`routine_no`),
  KEY `FK_routine_list_user_id` (`user_id`),
  CONSTRAINT `FK_routine_list_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `CK_routine_list_routine_add` CHECK ((`routine_add` in (_utf8mb4'Y',_utf8mb4'N'))),
  CONSTRAINT `CK_routine_list_routine_type` CHECK ((`routine_type` in (_utf8mb4'NIGHT',_utf8mb4'MORNING')))
) ENGINE=InnoDB AUTO_INCREMENT=61 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='전체 루틴 목록';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `sleep_records`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sleep_records` (
  `sleep_id` bigint NOT NULL AUTO_INCREMENT COMMENT '하룻밤 기록 번호',
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `sleep_date` date NOT NULL COMMENT '수면 기준 날짜',
  `sleep_started_at` datetime DEFAULT NULL COMMENT '잠든 시각',
  `woke_at` datetime DEFAULT NULL COMMENT '기상 확인 시각',
  PRIMARY KEY (`sleep_id`),
  KEY `idx_sleep_user_date` (`user_id`,`sleep_date`),
  CONSTRAINT `fk_sleep_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=48 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='하룻밤 기록';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `user_settings`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_settings` (
  `setting_id` bigint NOT NULL AUTO_INCREMENT COMMENT '설정 번호',
  `user_id` bigint NOT NULL COMMENT '회원 번호',
  `character_type` varchar(20) NOT NULL COMMENT '밤토리 캐릭터',
  `bed_time` time NOT NULL DEFAULT '23:00:00' COMMENT '목표 취침 시각',
  `wakeup_time` time NOT NULL DEFAULT '07:00:00' COMMENT '목표 기상 시각',
  `bed_times` json NOT NULL COMMENT '요일별 취침 시각 (월~일 7개, 알람 없는 요일 null)',
  `wakeup_times` json NOT NULL COMMENT '요일별 기상 시각 (월~일 7개, 알람 없는 요일 null)',
  `noise_type` varchar(20) NOT NULL DEFAULT 'S004' COMMENT '수면 사운드 종류',
  `bed_alarm_yn` char(1) NOT NULL DEFAULT 'N' COMMENT '취침 알림 여부',
  `wakeup_alarm_yn` char(1) NOT NULL DEFAULT 'N' COMMENT '기상 알림 여부',
  `wakeup_sound` varchar(255) NOT NULL DEFAULT '' COMMENT '기상 알람음 이름 (빈 값 = 기본 알람음)',
  PRIMARY KEY (`setting_id`),
  UNIQUE KEY `UQ_user_settings_user_id` (`user_id`),
  CONSTRAINT `FK_user_settings_user_id_users_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT `CK_user_settings_bed_alarm_yn` CHECK ((`bed_alarm_yn` in (_utf8mb4'Y',_utf8mb4'N'))),
  CONSTRAINT `CK_user_settings_bed_times` CHECK ((json_length(`bed_times`) = 7)),
  CONSTRAINT `CK_user_settings_noise_type` CHECK ((`noise_type` in (_utf8mb4'S001',_utf8mb4'S002',_utf8mb4'S003',_utf8mb4'S004',_utf8mb4'S005',_utf8mb4'S006'))),
  CONSTRAINT `CK_user_settings_wakeup_alarm_yn` CHECK ((`wakeup_alarm_yn` in (_utf8mb4'Y',_utf8mb4'N'))),
  CONSTRAINT `CK_user_settings_wakeup_times` CHECK ((json_length(`wakeup_times`) = 7))
) ENGINE=InnoDB AUTO_INCREMENT=29 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='개인 설정';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `users`
--

/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `user_id` bigint NOT NULL AUTO_INCREMENT COMMENT '회원 번호',
  `email` varchar(50) DEFAULT NULL COMMENT '이메일',
  `nick` varchar(50) NOT NULL COMMENT '닉네임',
  `login_key` varchar(255) NOT NULL COMMENT '고유번호',
  `user_role` varchar(10) NOT NULL COMMENT '회원 역할',
  `user_type` varchar(10) NOT NULL COMMENT '가입 유형',
  `user_status` varchar(20) NOT NULL COMMENT '회원 상태',
  `privacy_agree_yn` char(1) NOT NULL COMMENT '개인 정보 동의 여부',
  `news_agree_yn` char(1) NOT NULL DEFAULT 'N' COMMENT '이벤트·혜택 안내 수신 동의 여부 (선택)',
  `joined_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '가입 날짜',
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `UQ_users_social` (`user_type`,`login_key`),
  CONSTRAINT `CK_users_news_agree_yn` CHECK ((`news_agree_yn` in (_utf8mb4'Y',_utf8mb4'N'))),
  CONSTRAINT `CK_users_user_role` CHECK ((`user_role` in (_utf8mb4'ADMIN',_utf8mb4'USER'))),
  CONSTRAINT `CK_users_user_status` CHECK ((`user_status` in (_utf8mb4'ACTIVE',_utf8mb4'WITHDRAWN'))),
  CONSTRAINT `CK_users_user_type` CHECK ((`user_type` in (_utf8mb4'KAKAO',_utf8mb4'GOOGLE')))
) ENGINE=InnoDB AUTO_INCREMENT=1026 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='회원';
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-13 17:58:45
