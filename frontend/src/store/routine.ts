/**
 * [store/routine.ts] 루틴 (임시 전역 상태)
 * - 취침 루틴(bed) / 기상 루틴(wake) 따로 저장
 *   · custom: 사용자가 직접 추가한 루틴 (추천 루틴 목록 아래에 이어서 보임)
 *   · done: 오늘 완료한 루틴 (루틴 하루가 바뀌면 자동으로 비워짐)
 * - 루틴 하루: 자정이 아니라 '일어날 때' 바뀜 (그날 요일의 기상 시간 1시간 전). 예) 기상 07:00 → 06:00 에 바뀜
 *   · 요일마다 기상 시간이 다르면 요일별로 따로 (예: 토요일만 10:00 이면 토요일은 09:00 에 바뀜)
 *   · 설정에서 기상 알람을 꺼도 기상 시간 값은 남아 있으므로 똑같이 바뀜
 *   → 밤 12시를 넘겨 취침 루틴을 해도 개수가 그대로이고, 자고 일어나면 취침 · 기상 둘 다 0 부터
 * - 이 기기의 localStorage 에 기억 (저장이 막혀 있으면 기본값으로 동작)
 * - useRoutine(kind): 값이 바뀌면 그 값을 쓰는 화면이 바로 다시 그려짐
 * - TODO: 서버 루틴 API(features/routine/api.ts) 연결 후 교체
 */
import { useSyncExternalStore } from 'react'
import { CUSTOM_ROUTINE_MAX, type Routine, type RoutineKind } from '../constants/routines'
import { getSleepPlan } from './sleepPlan'

export type RoutineState = {
  custom: Routine[]
  done: { date: string; ids: string[] }
  previousDone?: Record<string, string[]>
}

const listeners = new Set<() => void>()
const cache: Partial<Record<RoutineKind, RoutineState>> = {}

const storageKey = (kind: RoutineKind) => `onbam.routine.v2.${kind}`

/** 하루가 바뀌는 시각: 기상 시간보다 몇 분 먼저 (조금 일찍 깨서 기상 루틴을 해도 오늘로 셈) */
const DAY_STARTS_BEFORE_WAKE_MINUTES = 60

/** 그 날짜(day)의 '루틴 하루'가 시작되는 순간 = 그 요일의 기상 시간 - 1시간 */
function dayStart(day: Date) {
  const plan = getSleepPlan()
  // wakeDays 는 월~일 순서(0 = 월요일), Date.getDay() 는 0 = 일요일 → (getDay() + 6) % 7 로 맞춤
  // 요일별 시간이 없으면 기본 기상 시간(wake)
  const wake = plan.wakeDays?.[(day.getDay() + 6) % 7] ?? plan.wake
  const [h, m] = wake.split(':').map(Number)
  // 그 날짜 0시에서 (기상 시각 - 1시간)만큼 지난 순간 (예: 기상 00:30 → 전날 23:30)
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m - DAY_STARTS_BEFORE_WAKE_MINUTES)
}

/** 지금이 어느 '루틴 하루'인지 (그 날짜 0시의 Date) */
function routineDay() {
  const now = new Date()
  // 내일 → 오늘 → 어제 순서로 보며, 시작 순간이 이미 지난 첫 날짜가 지금의 루틴 하루
  // (내일도 보는 이유: 내일 기상이 00:30 처럼 이르면 오늘 밤 23:30 에 이미 내일 하루가 시작됨)
  for (const offset of [1, 0, -1]) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
    if (dayStart(day) <= now) return day
  }
  // 위에서 항상 찾지만, 혹시 못 찾으면 달력 날짜
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** 기기 저장용 루틴 하루 (예: '2026-11-5'. 예전에 저장된 값과 같은 모양을 유지) */
function todayKey() {
  const day = routineDay()
  return `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`
}

/**
 * 서버에 보내는 루틴 하루 (예: '2026-11-05', 서버 LocalDate 형식)
 * - features/routine/api.ts 가 GET ?date= · PUT /completions/{date} 에 사용
 * - 기기의 리셋 기준과 같은 날짜를 보내야, 새벽에 한 취침 루틴이 서버에서 다음 날로 넘어가지 않음
 */
export function getRoutineDateKey() {
  const day = routineDay()
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

function load(): RoutineState {
  return { custom: [], done: { date: todayKey(), ids: [] } }
}

function read(kind: RoutineKind): RoutineState {
  try {
    const raw = localStorage.getItem(storageKey(kind))
    if (!raw) return load()
    const saved = JSON.parse(raw) as Partial<RoutineState>
    return {
      custom: Array.isArray(saved.custom) ? saved.custom : [],
      done: saved.done && typeof saved.done.date === 'string' ? saved.done : { date: todayKey(), ids: [] },
      ...(saved.previousDone ? { previousDone: saved.previousDone } : {}),
    }
  } catch {
    return load()
  }
}

export function getRoutine(kind: RoutineKind): RoutineState {
  let state = cache[kind] ?? read(kind)
  const today = todayKey()
  if (state.done.date !== today) {
    // Keep past completions when the next day's state is eventually saved.
    if (state.done.ids.length) {
      state = { ...state, previousDone: { ...state.previousDone, [state.done.date]: state.done.ids } }
    }
    state = { ...state, done: { date: today, ids: [] } }
  }
  cache[kind] = state
  return state
}

function save(kind: RoutineKind, next: RoutineState) {
  cache[kind] = next
  try {
    localStorage.setItem(storageKey(kind), JSON.stringify(next))
  } catch {
    // 저장이 막혀 있어도 앱은 그대로 동작
  }
  listeners.forEach((l) => l())
}

/** 오늘 완료 표시 (done=false 면 완료 취소) */
export function setDone(kind: RoutineKind, id: string, done: boolean) {
  const s = getRoutine(kind)
  const has = s.done.ids.includes(id)
  if (has === done) return
  const ids = done ? [...s.done.ids, id] : s.done.ids.filter((x) => x !== id)
  save(kind, { ...s, done: { date: s.done.date, ids } })
}

/** 직접 루틴 추가. 빈 문구면 false */
export function addCustom(kind: RoutineKind, label: string) {
  const text = label.trim().slice(0, CUSTOM_ROUTINE_MAX)
  if (!text) return false
  const s = getRoutine(kind)
  const id = `${kind}-custom-${Date.now().toString(36)}`
  save(kind, { ...s, custom: [...s.custom, { id, label: text }] })
  return true
}

/** 직접 추가한 루틴 삭제. 지우기 전 상태를 돌려줌 (되돌리기용 → restoreRoutine) */
export function removeCustom(kind: RoutineKind, id: string): RoutineState {
  const s = getRoutine(kind)
  save(kind, {
    custom: s.custom.filter((r) => r.id !== id),
    done: { ...s.done, ids: s.done.ids.filter((x) => x !== id) },
  })
  return s
}

/** 삭제 되돌리기: removeCustom 이 돌려준 상태로 복구 (그 사이 완료 표시한 것은 유지) */
export function restoreRoutine(kind: RoutineKind, before: RoutineState) {
  const now = getRoutine(kind)
  save(kind, { ...before, done: { date: now.done.date, ids: [...new Set([...now.done.ids, ...before.done.ids])] } })
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useRoutine(kind: RoutineKind) {
  return useSyncExternalStore(subscribe, () => getRoutine(kind))
}
