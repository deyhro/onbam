package com.onbam.backend.routine.service;

import com.onbam.backend.routine.dto.RoutineCreateRequestDto;
import com.onbam.backend.routine.dto.RoutineResponseDto;
import com.onbam.backend.routine.entity.ChooseRoutineListEntity;
import com.onbam.backend.routine.entity.RoutineCompletionEntity;
import com.onbam.backend.routine.entity.RoutineListEntity;
import com.onbam.backend.routine.entity.RoutineUserId;
import com.onbam.backend.routine.repository.ChooseRoutineListRepository;
import com.onbam.backend.routine.repository.RoutineCompletionRepository;
import com.onbam.backend.routine.repository.RoutineListRepository;
import com.onbam.backend.user.entity.UserEntity;
import com.onbam.backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

// 루틴 API의 실제 일을 하는 곳
// - 프론트는 bed / wake, DB는 NIGHT / MORNING 이라서 이 클래스에서 서로 바꿔 줌
// - 추천 루틴 : routine_list 1~20번 (user_id = NULL, routine_add = 'N')
// - 직접 추가 루틴 : routine_add = 'Y', user_id = 만든 회원, 번호는 DB 자동 번호(21번부터)
@Service
@RequiredArgsConstructor // final 필드를 자동으로 주입받는 생성자 생성
public class RoutineService {

    private final UserRepository userRepository;
    private final RoutineListRepository routineListRepository;
    private final ChooseRoutineListRepository chooseRoutineListRepository;
    private final RoutineCompletionRepository routineCompletionRepository;

    // ===== 1. 루틴 목록 조회 =====
    // 추천 루틴 + 내가 추가한 루틴을 한 번에 돌려줌 (고른 순서, 오늘 완료 여부 포함)
    // 정렬 : 고른 루틴(순서대로) 먼저 → 안 고른 루틴(번호순)
    @Transactional(readOnly = true) // 조회만 하므로 읽기 전용
    public List<RoutineResponseDto> getList(Long userId, String kind, LocalDate date) {
        String routineType = toRoutineType(kind);

        // ① 보여 줄 루틴 : 추천 루틴 + 내가 추가한 루틴
        List<RoutineListEntity> routines = new ArrayList<>();
        routines.addAll(routineListRepository.findByRoutineTypeAndUserIsNullOrderByRoutineNo(routineType));
        routines.addAll(routineListRepository.findByRoutineTypeAndUser_UserIdOrderByRoutineNo(routineType, userId));

        // ② 고른 루틴 번호 → 순서 (예: 3번 → 1, 21번 → 2)
        //   getId().getRoutineNo() : 복합 PK 안의 루틴 번호 (루틴 정보를 DB에서 또 꺼내지 않아도 됨)
        Map<Long, Integer> orderByNo = new HashMap<>();
        for (ChooseRoutineListEntity chosen :
                chooseRoutineListRepository.findByUser_UserIdAndRoutine_RoutineTypeOrderByRoutineOrder(userId, routineType)) {
            orderByNo.put(chosen.getId().getRoutineNo(), (int) chosen.getRoutineOrder());
        }

        // ③ 요청한 날짜(date)에 완료한 루틴 번호들
        //   completed_date 가 date 와 같을 때만 완료 → 어제 완료한 루틴은 오늘 자동으로 미완료
        Set<Long> doneNos = new HashSet<>();
        for (RoutineCompletionEntity completion :
                routineCompletionRepository.findByUser_UserIdAndRoutine_RoutineType(userId, routineType)) {
            if (date.equals(completion.getCompletedDate())) {
                doneNos.add(completion.getId().getRoutineNo());
            }
        }

        // ④ 응답 DTO로 바꾸기
        List<RoutineResponseDto> result = new ArrayList<>();
        for (RoutineListEntity routine : routines) {
            Long no = routine.getRoutineNo();
            result.add(new RoutineResponseDto(routine, orderByNo.get(no), doneNos.contains(no)));
        }

        // ⑤ 정렬 : 고른 루틴(order 있음)을 순서대로 앞에, 나머지는 번호순으로 뒤에
        //   order 가 null 이면 아주 큰 수로 취급해서 뒤로 보냄
        result.sort(Comparator
                .comparing((RoutineResponseDto r) -> r.getOrder() == null ? Integer.MAX_VALUE : r.getOrder())
                .thenComparing(RoutineResponseDto::getRoutineId));
        return result;
    }

    // ===== 2. 직접 루틴 추가 =====
    // 추가한 루틴은 고른 목록 맨 뒤에 자동으로 들어감 (프론트 답변 A4)
    @Transactional
    public RoutineResponseDto create(Long userId, RoutineCreateRequestDto request) {
        String routineType = toRoutineType(request.getKind());

        // 회원이 실제로 있는지 확인 → 없으면 404
        // findByIdForUpdate : 회원 줄을 잠금 → 동시에 추가해도 순서 번호가 겹치지 않음 (반드시 첫 DB 조회)
        UserEntity user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));

        // 이모지 : 안 보냈거나 빈 값("", 공백)이면 null → DB에 NULL로 저장 (프론트 요청)
        String emoji = request.getEmoji() == null || request.getEmoji().isBlank()
                ? null
                : request.getEmoji().trim();

        // routine_list 에 저장 (팀원이 만든 생성자 : routine_add = 'Y' 로 들어감)
        // trim() : 앞뒤 공백 제거 (예: "  물 한 잔 " → "물 한 잔")
        RoutineListEntity routine = new RoutineListEntity(user, request.getLabel().trim(), routineType, emoji);
        routineListRepository.save(routine); // 저장 후 routine.getRoutineNo() 에 자동 번호가 채워짐

        // 고른 목록 맨 뒤 순서 = 지금 가장 큰 순서 + 1 (고른 게 없으면 1)
        int lastOrder = 0;
        for (ChooseRoutineListEntity chosen :
                chooseRoutineListRepository.findByUser_UserIdAndRoutine_RoutineTypeOrderByRoutineOrder(userId, routineType)) {
            lastOrder = Math.max(lastOrder, chosen.getRoutineOrder());
        }
        int newOrder = lastOrder + 1;
        chooseRoutineListRepository.save(new ChooseRoutineListEntity(user, routine, (short) newOrder));

        // 방금 만든 루틴 : 고른 상태(newOrder), 아직 미완료(false)
        return new RoutineResponseDto(routine, newOrder, false);
    }

    // ===== 3. 직접 추가한 루틴 삭제 =====
    // 추천 루틴, 남이 만든 루틴은 삭제 금지 → 403
    @Transactional
    public void delete(Long userId, Long routineId) {
        RoutineListEntity routine = routineListRepository.findById(routineId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "루틴을 찾을 수 없습니다."));

        // 내가 직접 추가한 루틴인지 확인 (routine_add = 'Y' 이고 user_id = 나)
        boolean mine = "Y".equals(routine.getRoutineAdd())
                && routine.getUser() != null
                && userId.equals(routine.getUser().getUserId());
        if (!mine) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "직접 추가한 내 루틴만 삭제할 수 있습니다.");
        }

        // ★ 고른 목록(choose_routine_list)과 완료 기록(routine_completion)은
        //   DB의 ON DELETE CASCADE 규칙으로 같이 지워짐 → 따로 지우지 않아도 됨
        routineListRepository.delete(routine);
    }

    // ===== 4. 고른 루틴과 순서 저장 =====
    // 그 종류(bed / wake)의 고른 목록을 routineIds 순서대로 통째로 바꿈
    @Transactional
    public List<RoutineResponseDto> saveSelection(Long userId, String kind, List<Long> routineIds, LocalDate today) {
        String routineType = toRoutineType(kind);

        // 같은 번호가 두 번 들어오면 400 (예: [3, 3])
        if (new HashSet<>(routineIds).size() != routineIds.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "같은 루틴이 두 번 들어 있습니다.");
        }

        // findByIdForUpdate : 회원 줄을 잠금 → 동시에 저장해도 차례대로 실행되어 중복 INSERT(500)가 안 생김
        //   (이 줄이 첫 DB 조회여야 함 : 잠금을 기다린 뒤에 조회해야 먼저 끝난 요청의 결과가 보임)
        UserEntity user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));

        // 보낸 번호마다 검사 : 있는 루틴인지, 종류가 맞는지, 추천 또는 내 루틴인지 → 아니면 400
        Map<Long, RoutineListEntity> routineByNo = new HashMap<>();
        for (RoutineListEntity routine : routineListRepository.findAllById(routineIds)) {
            routineByNo.put(routine.getRoutineNo(), routine);
        }
        for (Long no : routineIds) {
            RoutineListEntity routine = routineByNo.get(no);
            if (routine == null || !routineType.equals(routine.getRoutineType()) || !canUse(userId, routine)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "고를 수 없는 루틴입니다. (번호 " + no + ")");
            }
        }

        // 지금 고른 목록 (루틴 번호 → 고른 기록)
        Map<Long, ChooseRoutineListEntity> chosenByNo = new HashMap<>();
        for (ChooseRoutineListEntity chosen :
                chooseRoutineListRepository.findByUser_UserIdAndRoutine_RoutineTypeOrderByRoutineOrder(userId, routineType)) {
            chosenByNo.put(chosen.getId().getRoutineNo(), chosen);
        }

        // 새 목록 순서대로 1, 2, 3 ... 매기기
        //   이미 고른 루틴 → 순서만 바꿈 (팀원이 만든 changeOrder, 변경 감지로 UPDATE)
        //   새로 고른 루틴 → 새로 저장 (INSERT)
        for (int i = 0; i < routineIds.size(); i++) {
            Long no = routineIds.get(i);
            short order = (short) (i + 1);
            ChooseRoutineListEntity chosen = chosenByNo.remove(no); // 꺼내면서 목록에서 지움
            if (chosen != null) {
                chosen.changeOrder(order);
            } else {
                chooseRoutineListRepository.save(new ChooseRoutineListEntity(user, routineByNo.get(no), order));
            }
        }

        // 새 목록에 없는(빠진) 루틴은 고른 목록에서 삭제 (DELETE)
        chooseRoutineListRepository.deleteAll(chosenByNo.values());

        // 바뀐 결과를 목록 조회와 같은 모양으로 돌려줌
        //   flush() : 위에서 바꾼 내용을 DB에 먼저 반영한 뒤 다시 조회하기 위해
        chooseRoutineListRepository.flush();
        return getList(userId, kind, today);
    }

    // ===== 5. 완료 표시·취소 =====
    // done = true  → completed_date = date (기록이 없으면 새로 만듦)
    // done = false → completed_date = NULL
    @Transactional
    public void setDone(Long userId, Long routineId, LocalDate date, boolean done) {
        // 회원 줄을 맨 먼저 잠금 → 완료 버튼을 연타해도 차례대로 실행되어 중복 INSERT(500)가 안 생김
        //   (이 줄이 첫 DB 조회여야 함 : 잠금을 기다린 뒤에 조회해야 먼저 끝난 요청의 결과가 보임)
        UserEntity user = userRepository.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "회원을 찾을 수 없습니다."));

        RoutineListEntity routine = routineListRepository.findById(routineId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "루틴을 찾을 수 없습니다."));
        if (!canUse(userId, routine)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 루틴만 완료 표시할 수 있습니다.");
        }

        // 복합 PK(회원 번호 + 루틴 번호)로 기존 완료 기록 찾기
        RoutineCompletionEntity completion = routineCompletionRepository
                .findById(new RoutineUserId(userId, routineId))
                .orElse(null);

        if (completion != null) {
            // 기록이 있으면 날짜만 바꿈 (팀원이 만든 complete / cancel, 변경 감지로 UPDATE)
            if (done) {
                completion.complete(date);
            } else {
                completion.cancel();
            }
        } else if (done) {
            // 처음 완료하는 루틴이면 새로 저장 (INSERT) - user 는 맨 위에서 잠그며 조회한 회원
            routineCompletionRepository.save(new RoutineCompletionEntity(user, routine, date));
        }
        // 기록이 없는데 취소(false) → 할 일 없음
    }

    // 공통 : 프론트 값(bed / wake) → DB 값(NIGHT / MORNING), 그 외 값이면 400
    private String toRoutineType(String kind) {
        if ("bed".equals(kind)) return "NIGHT";
        if ("wake".equals(kind)) return "MORNING";
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "루틴 종류(kind)는 bed 또는 wake입니다.");
    }

    // 공통 : 이 회원이 쓸 수 있는 루틴인지 (추천 루틴이거나, 내가 추가한 루틴)
    private boolean canUse(Long userId, RoutineListEntity routine) {
        return routine.getUser() == null || userId.equals(routine.getUser().getUserId());
    }
}
