/**
 * [store/routine.ts] 루틴 (임시 전역 상태)
 * - 취침 루틴(bed) / 기상 루틴(wake) 따로 저장
 *   · custom: 사용자가 직접 추가한 루틴 (추천 루틴 목록 아래에 이어서 보임)
 *   · done: 오늘 완료한 루틴 (날짜가 바뀌면 자동으로 비워짐)
 * - 이 기기의 localStorage 에 기억 (저장이 막혀 있으면 기본값으로 동작)
 * - useRoutine(kind): 값이 바뀌면 그 값을 쓰는 화면이 바로 다시 그려짐
 * - TODO: 서버 루틴 API(features/routine/api.ts) 연결 후 교체
 */
import { useSyncExternalStore } from 'react'
import { CUSTOM_ROUTINE_MAX, type Routine, type RoutineKind } from '../constants/routines'

export type RoutineState = {
  custom: Routine[]
  done: { date: string; ids: string[] }
  previousDone?: Record<string, string[]>
}

const listeners = new Set<() => void>()
const cache: Partial<Record<RoutineKind, RoutineState>> = {}

const storageKey = (kind: RoutineKind) => `onbam.routine.v2.${kind}`

function todayKey() {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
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
