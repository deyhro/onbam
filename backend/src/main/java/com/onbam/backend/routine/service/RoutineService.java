package com.onbam.backend.routine.service;

import com.onbam.backend.routine.dto.RoutineCreateRequestDto;
import com.onbam.backend.routine.dto.RoutineResponseDto;
import com.onbam.backend.routine.entity.ChooseRoutineListEntity;
import com.onbam.backend.routine.entity.RoutineCompletionEntity;
import com.onbam.backend.routine.entity.RoutineDailyLogEntity;
import com.onbam.backend.routine.entity.RoutineListEntity;
import com.onbam.backend.routine.entity.RoutineUserId;
import com.onbam.backend.routine.repository.ChooseRoutineListRepository;
import com.onbam.backend.routine.repository.RoutineCompletionRepository;
import com.onbam.backend.routine.repository.RoutineDailyLogRepository;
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
// - [11/27 추가] 날짜별 루틴 기록 : routine_daily_log 에 그날 고른 루틴 목록 + 실천 여부를 남김
//   (고른 루틴 저장 · 완료 표시를 할 때 함께 저장, 일별 리포트에서 지난 날짜 루틴을 보여 줄 때 사용)
@Service
@RequiredArgsConstructor // final 필드를 자동으로 주입받는 생성자 생성
public class RoutineService {

    private final UserRepository userRepository;
    private final RoutineListRepository routineListRepository;
    private final ChooseRoutineListRepository chooseRoutineListRepository;
    private final RoutineCompletionRepository routineCompletionRepository;
    private final RoutineDailyLogRepository routineDailyLogRepository; // [11/27 추가] 날짜별 루틴 기록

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

        // trim() : 앞뒤 공백 제거 (예: "  물 한 잔 " → "물 한 잔")
        String label = request.getLabel().trim();

        // [12/3 추가] 같은 종류(취침 / 기상)에 같은 이름 루틴이 이미 있으면 409
        //   (추천 루틴 + 내가 추가한 루틴 중, 앞뒤 공백을 뺀 이름이 완전히 같은 것)
        //   프론트가 추가 창에서 먼저 막고, 서버는 놓쳤을 때를 위한 안전장치
        if (hasSameName(userId, routineType, label)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "이미 있는 루틴입니다.");
        }

        // routine_list 에 저장 (팀원이 만든 생성자 : routine_add = 'Y' 로 들어감)
        RoutineListEntity routine = new RoutineListEntity(user, label, routineType, emoji);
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
        // ★ [11/27 추가] 날짜별 기록(routine_daily_log)은 지워지지 않고 routine_no 만 NULL 이 됨
        //   (DB의 ON DELETE SET NULL 규칙) → 지난 날짜 리포트에는 복사해 둔 이름 · 이모지로 계속 보임
        routineListRepository.delete(routine);
    }

    // ===== 4. 고른 루틴과 순서 저장 =====
    // 그 종류(bed / wake)의 고른 목록을 routineIds 순서대로 통째로 바꿈
    // [11/27 변경] 날짜 이름 today → date : 이제 앱이 보낸 '루틴 하루'가 들어올 수 있음 (안 보내면 서버 오늘 날짜)
    //             그날 기록(routine_daily_log)도 새 목록에 맞춤
    @Transactional
    public List<RoutineResponseDto> saveSelection(Long userId, String kind, List<Long> routineIds, LocalDate date) {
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

        // [11/27 추가] 그날 기록(routine_daily_log)도 새 목록에 맞춤
        syncDailyLog(user, userId, routineType, date, routineIds, routineByNo);

        // 바뀐 결과를 목록 조회와 같은 모양으로 돌려줌
        //   flush() : 위에서 바꾼 내용을 DB에 먼저 반영한 뒤 다시 조회하기 위해
        chooseRoutineListRepository.flush();
        return getList(userId, kind, date);
    }

    // ===== 5. 완료 표시·취소 =====
    // done = true  → completed_date = date (기록이 없으면 새로 만듦)
    // done = false → completed_date = NULL
    // [11/27 추가] 그날 기록(routine_daily_log)에도 실천 여부를 저장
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

        // [11/27 추가] 그날 기록(routine_daily_log)에도 실천 여부 저장
        markDailyLog(user, userId, routine, date, done);
    }

    // ===== [11/27 추가] 날짜별 루틴 기록 (routine_daily_log) =====

    // 공통 : 그날 기록 가져오기 → 아직 없으면 "지금 고른 목록"으로 새로 만듦 (모두 미실천 N)
    //   그날 처음 완료 표시를 할 때 그날 고른 루틴 목록을 복사해 두는 역할
    //   (지난 날짜에 처음 완료 표시를 해도 "지금" 고른 목록으로 만들어짐 : 서버는 그날 목록을 알 수 없음)
    private List<RoutineDailyLogEntity> findOrCreateDailyLog(UserEntity user, Long userId,
                                                             String routineType, LocalDate date) {
        List<RoutineDailyLogEntity> dailyLogs = routineDailyLogRepository
                .findByUser_UserIdAndRoutineDateAndRoutineTypeOrderByRoutineOrder(userId, date, routineType);
        if (!dailyLogs.isEmpty()) {
            return dailyLogs; // 이미 그날 기록이 있음
        }

        // 지금 고른 목록을 순서대로 복사 (이름 · 이모지 · 종류는 Entity 생성자가 복사)
        List<RoutineDailyLogEntity> created = new ArrayList<>();
        for (ChooseRoutineListEntity chosen :
                chooseRoutineListRepository.findByUser_UserIdAndRoutine_RoutineTypeOrderByRoutineOrder(userId, routineType)) {
            created.add(new RoutineDailyLogEntity(user, date, chosen.getRoutine(), chosen.getRoutineOrder()));
        }
        return routineDailyLogRepository.saveAll(created); // 여러 줄 한 번에 저장 (INSERT)
    }

    // 완료 표시 · 취소를 그날 기록에 반영
    private void markDailyLog(UserEntity user, Long userId, RoutineListEntity routine,
                              LocalDate date, boolean done) {
        List<RoutineDailyLogEntity> dailyLogs = findOrCreateDailyLog(user, userId, routine.getRoutineType(), date);

        // 그날 기록에서 이 루틴의 줄을 찾아 실천 여부만 바꿈 (변경 감지로 UPDATE)
        //   getRoutine() 이 null 인 줄 = 이미 지워진 루틴 → 비교하지 않고 건너뜀
        for (RoutineDailyLogEntity dailyLog : dailyLogs) {
            if (dailyLog.getRoutine() != null
                    && routine.getRoutineNo().equals(dailyLog.getRoutine().getRoutineNo())) {
                if (done) {
                    dailyLog.complete();
                } else {
                    dailyLog.cancel();
                }
                return;
            }
        }

        // 그날 기록에 없는 루틴을 완료 표시한 경우 (예: 그날 기록을 만든 뒤에 새로 추가한 루틴)
        //   → 그날 기록 맨 뒤에 실천(Y)으로 추가
        if (done) {
            // [12/3 추가] 오늘 지운 같은 이름 루틴의 줄이 남아 있으면 → 새 줄 대신 그 줄을 이어 씀
            RoutineDailyLogEntity deleted = findDeletedSameName(dailyLogs, routine);
            if (deleted != null) {
                deleted.relink(routine);
                deleted.complete();
                return;
            }
            int lastOrder = 0;
            for (RoutineDailyLogEntity dailyLog : dailyLogs) {
                lastOrder = Math.max(lastOrder, dailyLog.getRoutineOrder());
            }
            RoutineDailyLogEntity added = new RoutineDailyLogEntity(user, date, routine, (short) (lastOrder + 1));
            added.complete();
            routineDailyLogRepository.save(added);
        }
        // 그날 기록에 없는데 취소(false) → 할 일 없음
    }

    // 고른 루틴을 저장할 때 그날 기록도 새 목록에 맞춤
    //   - 새 목록에 있는 루틴 : 그날 기록에 이미 있으면 순서만 바꾸고, 없으면 새 줄 추가 (미실천 N)
    //   - 새 목록에서 빠진 루틴 : 그날 실천했으면 남기고(새 목록 뒤로), 실천 안 했으면 지움
    //     (루틴을 지워서 routine 이 NULL 이 된 줄도 같은 규칙)
    //   그날 기록이 아직 없으면 → 새 목록이 그대로 그날 기록이 됨
    private void syncDailyLog(UserEntity user, Long userId, String routineType, LocalDate date,
                              List<Long> routineIds, Map<Long, RoutineListEntity> routineByNo) {
        List<RoutineDailyLogEntity> dailyLogs = routineDailyLogRepository
                .findByUser_UserIdAndRoutineDateAndRoutineTypeOrderByRoutineOrder(userId, date, routineType);

        // 그날 기록 (루틴 번호 → 줄). 루틴이 지워진 줄(routine = NULL)은 번호가 없어서 leftovers 에 바로 넣음
        Map<Long, RoutineDailyLogEntity> logByNo = new HashMap<>();
        List<RoutineDailyLogEntity> leftovers = new ArrayList<>();
        for (RoutineDailyLogEntity dailyLog : dailyLogs) {
            if (dailyLog.getRoutine() != null) {
                logByNo.put(dailyLog.getRoutine().getRoutineNo(), dailyLog);
            } else {
                leftovers.add(dailyLog);
            }
        }

        // 새 목록 순서대로 1, 2, 3 ...
        for (int i = 0; i < routineIds.size(); i++) {
            Long no = routineIds.get(i);
            short order = (short) (i + 1);
            RoutineDailyLogEntity dailyLog = logByNo.remove(no); // 꺼내면서 목록에서 지움
            if (dailyLog != null) {
                dailyLog.changeOrder(order); // 이미 있는 줄 → 순서만 바꿈 (UPDATE)
                continue;
            }
            RoutineListEntity routine = routineByNo.get(no);
            // [12/3 추가] 오늘 지운 같은 이름 루틴의 줄이 남아 있으면 → 새 줄 대신 그 줄을 이 루틴에 다시 연결
            //   (지금 leftovers 에는 루틴이 지워진 줄만 들어 있음)
            RoutineDailyLogEntity deleted = findDeletedSameName(leftovers, routine);
            if (deleted != null) {
                leftovers.remove(deleted); // 아래 "빠진 줄" 정리에서 다시 다루지 않도록 꺼냄
                deleted.relink(routine);
                deleted.changeOrder(order);
                if (deleted.isDone()) {
                    completeToday(user, userId, routine, date); // 앱 실천하기 화면에도 완료로 보이게
                }
            } else {
                routineDailyLogRepository.save(new RoutineDailyLogEntity(user, date, routine, order)); // INSERT
            }
        }

        // 새 목록에서 빠진 줄 : 원래 순서대로 보면서
        //   실천(Y) → 새 목록 뒤에 이어서 남김 / 미실천(N) → 지움
        leftovers.addAll(logByNo.values());
        leftovers.sort(Comparator.comparingInt(RoutineDailyLogEntity::getRoutineOrder));
        int nextOrder = routineIds.size();
        List<RoutineDailyLogEntity> removed = new ArrayList<>();
        for (RoutineDailyLogEntity dailyLog : leftovers) {
            if (dailyLog.isDone()) {
                nextOrder++;
                dailyLog.changeOrder((short) nextOrder);
            } else {
                removed.add(dailyLog);
            }
        }
        routineDailyLogRepository.deleteAll(removed); // DELETE
    }

    // [12/3 추가] 같은 종류에 같은 이름 루틴이 이미 있는지 (직접 추가할 때 검사)
    //   추천 루틴 + 내가 추가한 루틴 중, 앞뒤 공백을 뺀 이름이 label 과 완전히 같으면 true
    //   예) "물 한 잔 마시기" 가 추천 루틴에 있으면 같은 이름으로 추가 불가 / "물 한잔 마시기" 는 다른 이름
    private boolean hasSameName(Long userId, String routineType, String label) {
        List<RoutineListEntity> routines = new ArrayList<>();
        routines.addAll(routineListRepository.findByRoutineTypeAndUserIsNullOrderByRoutineNo(routineType));
        routines.addAll(routineListRepository.findByRoutineTypeAndUser_UserIdOrderByRoutineNo(routineType, userId));
        for (RoutineListEntity routine : routines) {
            if (label.equals(routine.getRoutineName().trim())) {
                return true;
            }
        }
        return false;
    }

    // [12/3 추가] 그날 기록 중 "루틴이 지워진 줄(routine = NULL)"이면서 이름이 같은 줄 찾기, 없으면 null
    //   오늘 실천하고 지운 루틴을 같은 이름으로 다시 추가했을 때 기록이 두 줄이 되지 않게 하려고 씀
    private RoutineDailyLogEntity findDeletedSameName(List<RoutineDailyLogEntity> dailyLogs, RoutineListEntity routine) {
        for (RoutineDailyLogEntity dailyLog : dailyLogs) {
            if (dailyLog.getRoutine() == null && routine.getRoutineName().equals(dailyLog.getRoutineName())) {
                return dailyLog;
            }
        }
        return null;
    }

    // [12/3 추가] 이 루틴을 그날(date) 완료로 저장 (routine_completion)
    //   지운 루틴의 실천 기록(Y)을 새 루틴이 이어받았을 때, 앱 실천하기 화면에도 완료로 보이게 함
    //   기록이 있으면 날짜만 바꾸고(변경 감지로 UPDATE), 없으면 새로 저장(INSERT) : setDone 과 같은 방식
    private void completeToday(UserEntity user, Long userId, RoutineListEntity routine, LocalDate date) {
        RoutineCompletionEntity completion = routineCompletionRepository
                .findById(new RoutineUserId(userId, routine.getRoutineNo()))
                .orElse(null);
        if (completion != null) {
            completion.complete(date);
        } else {
            routineCompletionRepository.save(new RoutineCompletionEntity(user, routine, date));
        }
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