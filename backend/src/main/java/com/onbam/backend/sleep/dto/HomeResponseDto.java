package com.onbam.backend.sleep.dto;

import lombok.Getter;

import java.time.LocalDate;
import java.time.LocalTime;

// 메인 화면에 보낼 데이터를 한 상자에 담는 DTO (Data Transfer Object = 데이터 전달용 객체)
//
// ★ 왜 Entity를 그대로 보내지 않고 DTO를 따로 만드나?
//   - 메인 화면 정보는 테이블 3개(users, user_settings, morning_checkins)에 흩어져 있음
//     → 필요한 것만 골라 한 상자에 모아야 함
//   - Entity를 그대로 보내면 필요 없는 값(login_key 등)까지 나갈 수 있음
//
// @Getter : 스프링이 이 객체를 JSON으로 바꿀 때 getXxx() 메서드로 값을 읽음
//           → getNick() 이 있으면 JSON에 "nick" 항목이 생김
@Getter
public class HomeResponseDto {

    // final : 한 번 담으면 바뀌지 않음 (응답용이라 바꿀 일이 없음)
    private final Long userId;              // 회원 번호
    private final String nick;              // 닉네임
    private final Integer satisfaction;     // 가장 최근 수면 만족도 (0~100, 기록 없으면 null)
    private final LocalDate satisfactionDate; // 그 만족도를 체크한 날짜 (기록 없으면 null)
    private final LocalTime bedTime;        // 사용자가 설정한 목표 취침 시각
    private final LocalTime wakeupTime;     // 사용자가 설정한 목표 기상 시각

    // ★ 왜 satisfaction은 int가 아니라 Integer?
    //   int는 null을 담을 수 없음 → 기록이 없을 때 0점으로 보내져서 "0점"과 "기록 없음"을 구분 못 함
    //   Integer는 null을 담을 수 있음 → JSON에 "satisfaction": null 로 나감

    // 생성자 : Service가 값을 모아서 이 상자를 만들 때 사용
    public HomeResponseDto(Long userId, String nick, Integer satisfaction,
                           LocalDate satisfactionDate, LocalTime bedTime, LocalTime wakeupTime) {
        this.userId = userId;
        this.nick = nick;
        this.satisfaction = satisfaction;
        this.satisfactionDate = satisfactionDate;
        this.bedTime = bedTime;
        this.wakeupTime = wakeupTime;
    }
}
