/**
 * [features/report/reportRoutines.ts] 일일 리포트 '실천한 루틴' (취침 · 기상)
 * - 이 기기에 저장된 루틴 기록으로 그날 실천한 루틴을 만듦 (store/routine 의 날짜별 완료 기록)
 *   · 루틴 목록: 지금 고른 루틴 (루틴 화면과 같은 순서) + 그날 실천했지만 지금은 빠진 루틴
 *   · 이모지: 루틴 화면과 똑같이 — 추천 루틴은 정해진 이모지, 직접 추가한 루틴은 사용자가 고른 이모지 (안 골랐으면 빈칸)
 * - 서버(routine_completion)는 아직 루틴마다 기록이 한 줄만 남아 지난 날짜를 알 수 없어서 기기 기록을 씀
 *   (서버에 날짜별 기록이 생기면 이 파일만 서버 값으로 바꾸면 됨)
 */
import type { Routine, RoutineKind } from '../../constants/routines'
import { getRoutine } from '../../store/routine'
import { getRoutineSelection, routineList, selectedRoutines } from '../../store/routineSelection'

export type ReportRoutineItem = { id: string; label: string; emoji: string; done: boolean }

/** store/routine 의 날짜 키 ('2026-11-5', 앞에 0 없음) */
const routineDateKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`

/** 그날 실천한 루틴 id 목록 */
function doneIds(kind: RoutineKind, date: Date) {
  const state = getRoutine(kind)
  const key = routineDateKey(date)
  if (state.done.date === key) return state.done.ids
  return state.previousDone?.[key] ?? []
}

/** 그날의 취침 또는 기상 루틴 목록 (실천 여부 포함) */
export function readDayRoutines(kind: RoutineKind, date: Date): ReportRoutineItem[] {
  const selection = getRoutineSelection(kind)
  const catalog = routineList(kind, selection.custom)
  const done = doneIds(kind, date)
  const byId = new Map(catalog.map((item) => [item.id, item]))
  const chosen = selectedRoutines(catalog, selection)
  // 그날 실천했지만 지금은 고르지 않은 루틴도 목록에 넣음 (목록에서 찾을 수 있을 때만)
  const extra = done.filter((id) => !chosen.some((item) => item.id === id)).flatMap((id) => byId.get(id) ?? [])
  return [...chosen, ...extra].map((item: Routine) => ({
    id: item.id,
    label: item.label,
    emoji: item.emoji ?? '',
    done: done.includes(item.id),
  }))
}
