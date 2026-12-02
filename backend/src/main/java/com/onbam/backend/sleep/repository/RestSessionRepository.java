package com.onbam.backend.sleep.repository;

import com.onbam.backend.sleep.entity.RestSessionEntity;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

// rest_sessions(휴식모드 기록) 테이블 창구
public interface RestSessionRepository extends JpaRepository<RestSessionEntity, Long> {

    // [12/2 추가] 이 회원의 "아직 끝나지 않은" 휴식 기록 중 가장 최근 것 (= 지금 수면모드가 켜져 있는지 확인용)
    //   대화 자동 종료(ChatService.finishIfStillIdle) 때 호출
    //   메서드 이름 해석 : findTop(1개만) + By User_UserId(회원 번호) + And EndedAtIsNull(끝난 시각 없음)
    //                      + OrderBy StartedAtDesc, RestIdDesc (최근 시작한 것부터)
    //   실제 SQL (대략) : SELECT * FROM rest_sessions WHERE user_id = ? AND ended_at IS NULL
    //                     ORDER BY started_at DESC, rest_id DESC LIMIT 1
    //   Optional : 없을 수도 있음 (수면모드가 꺼져 있으면 비어 있음)
    Optional<RestSessionEntity> findTopByUser_UserIdAndEndedAtIsNullOrderByStartedAtDescRestIdDesc(Long userId);

    // [12/2 추가] 같은 하룻밤 기록(sleepId)에 이 휴식(restId)보다 먼저 만든 휴식이 있는지
    //   있으면 true → 그날 밤 두 번째 이후 수면모드 / 없으면 false → 그날 밤 첫 수면모드
    //   rest_id 는 만들어진 순서대로 커지므로 "더 작은 번호 = 더 먼저 만든 휴식"
    //   실제 SQL (대략) : SELECT 1 FROM rest_sessions WHERE sleep_id = ? AND rest_id < ? LIMIT 1
    boolean existsBySleepRecord_SleepIdAndRestIdLessThan(Long sleepId, Long restId);
}
