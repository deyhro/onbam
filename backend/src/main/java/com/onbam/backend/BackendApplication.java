package com.onbam.backend;

import java.util.TimeZone; // [12/2 추가] 시간대(TimeZone)를 다루는 자바 기본 클래스

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class BackendApplication {

	public static void main(String[] args) {
		// [12/2 추가] 서버 시간대를 한국 시간(Asia/Seoul)으로 고정
		//   LocalDateTime.now(), LocalDate.now() 는 "서버 컴퓨터의 시간대"로 지금 시각을 계산함
		//   배포 서버가 UTC(한국보다 9시간 늦음)이면 저장되는 시각이 9시간 밀리고,
		//   정오 규칙 날짜 · 33분 자동 종료 판단 · 루틴의 "오늘" 날짜가 모두 틀어짐
		//   → 서버가 켜지기 전(SpringApplication.run 보다 먼저)에 정해 두면
		//     어느 컴퓨터에서 켜도 한국 시간으로 계산함
		//   ※ "Asia/Seoul" 철자가 틀리면 오류 없이 영국 시간(GMT)이 되므로 그대로 복사할 것
		TimeZone.setDefault(TimeZone.getTimeZone("Asia/Seoul"));

		SpringApplication.run(BackendApplication.class, args);
	}

}