/**
 * [store/routineSelection.ts] 고른 루틴 · 직접 추가한 루틴 (계정마다 따로, 이 기기에 저장)
 * - selectedIds: 실천하기 화면에 나오는 루틴 (고른 순서)
 * - custom: 사용자가 직접 추가한 루틴 (이모지 포함)
 * - useRoutineProgress: 메인 홈 수면 계획 줄에 보여줄 'N개 중 M개 완료'
 */
import { useSyncExternalStore } from 'react'
import { RECOMMENDED_ROUTINES, type Routine, type RoutineKind } from '../constants/routines'
import { getAccessToken } from '../features/auth/tokenStorage'
import { getRoutine, useRoutine } from './routine'

export type RoutineSelection = {
  custom: Routine[]
  selectedIds: string[]
  manualOrder?: true
}

const empty: RoutineSelection = { custom: [], selectedIds: [] }
const listeners = new Set<() => void>()
const cache = new Map<string, { raw: string; selection: RoutineSelection }>()

function selectionKey(kind: RoutineKind) {
  let account = 'guest'
  try {
    const payload = getAccessToken()?.split('.')[1]
    if (payload) {
      const { sub } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
      if (typeof sub === 'string' && /^\d+$/.test(sub)) account = sub
    }
  } catch {
    // Unsigned sessions use their own selection.
  }
  return `onbam.routine.selection.${account}.${kind}`
}

function read(key: string, kind: RoutineKind): RoutineSelection {
  try {
    const raw = localStorage.getItem(key)
      ?? localStorage.getItem(key.replace('.selection.', '.v3.'))
    if (raw === null && key === `onbam.routine.selection.guest.${kind}`) {
      // Legacy custom items have no account owner.
      const custom = getRoutine(kind).custom
      const previous = cache.get(key)
      const legacy = JSON.stringify({ custom, selectedIds: [] })
      if (previous?.raw === legacy) return previous.selection
      const selection = { custom, selectedIds: [] }
      cache.set(key, { raw: legacy, selection })
      return selection
    }
    if (raw === null) return empty
    const previous = cache.get(key)
    if (previous?.raw === raw) return previous.selection
    const saved = JSON.parse(raw) as Partial<RoutineSelection>
    const selection = {
      custom: Array.isArray(saved.custom) ? saved.custom : [],
      selectedIds: Array.isArray(saved.selectedIds) ? saved.selectedIds : [],
      ...(saved.manualOrder === true ? { manualOrder: true as const } : {}),
    }
    cache.set(key, { raw, selection })
    return selection
  } catch {
    return empty
  }
}

export function saveRoutineSelection(key: string, kind: RoutineKind, selection: RoutineSelection) {
  if (key !== selectionKey(kind)) return false
  try {
    const raw = JSON.stringify(selection)
    localStorage.setItem(key, raw)
    cache.set(key, { raw, selection })
  } catch {
    return false
  }
  listeners.forEach(listener => listener())
  return true
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

/** 지금 로그인한 계정의 루틴 선택 저장 키 (features/routine/api.ts 가 서버 결과를 저장할 때 사용) */
export function getRoutineSelectionKey(kind: RoutineKind) {
  return selectionKey(kind)
}

/** 지금 계정의 루틴 선택값을 읽음 (화면 밖에서 읽을 때 사용) */
export function getRoutineSelection(kind: RoutineKind) {
  return read(selectionKey(kind), kind)
}

type RoutineDayCompletion = { doneIds: string[]; complete: boolean }

function completionKey(kind: RoutineKind) {
  return selectionKey(kind).replace('.selection.', '.completion.')
}

function readCompletionHistory(key: string): Record<string, RoutineDayCompletion> {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

/** Record the selected set's completion when the user checks or unchecks a routine. */
export function recordRoutineCompletion(kind: RoutineKind, id: string, done: boolean) {
  const selection = getRoutineSelection(kind)
  const selected = selectedRoutines(routineList(kind, selection.custom), selection)
  if (!selected.some(item => item.id === id)) return

  const date = getRoutine(kind).done.date
  const key = completionKey(kind)
  const history = readCompletionHistory(key)
  const doneIds = new Set(history[date]?.doneIds ?? [])
  if (done) doneIds.add(id)
  else doneIds.delete(id)

  history[date] = {
    doneIds: [...doneIds],
    complete: selected.every(item => doneIds.has(item.id)),
  }
  try {
    localStorage.setItem(key, JSON.stringify(history))
  } catch {
    // Routine checkboxes still work when local history cannot be saved.
  }
}

export function getCompletedRoutineDates(kind: RoutineKind) {
  return new Set(Object.entries(readCompletionHistory(completionKey(kind)))
    .filter(([, day]) => day?.complete === true)
    .map(([date]) => date))
}

export function useRoutineSelection(key: string, kind: RoutineKind) {
  return useSyncExternalStore(subscribe, () => read(key, kind))
}

export function useRoutineSelectionKey(kind: RoutineKind) {
  return useSyncExternalStore(subscribe, () => selectionKey(kind))
}

/** 고르기 화면 목록: 직접 추가한 루틴(최근 것이 맨 위) → 추천 루틴 */
export function routineList(kind: RoutineKind, custom: Routine[]) {
  return [...[...custom].reverse(), ...RECOMMENDED_ROUTINES[kind]]
}

/** 고른 루틴만 (순서를 정해 저장했으면 그 순서, 아니면 목록 순서) */
export function selectedRoutines(catalog: Routine[], selection: RoutineSelection) {
  if (!selection.manualOrder) return catalog.filter(item => selection.selectedIds.includes(item.id))
  const items = new Map(catalog.map(item => [item.id, item]))
  return selection.selectedIds.flatMap(id => items.get(id) ?? [])
}

/** 메인 홈용: 고른 루틴 수(total)와 오늘 완료한 수(done). 값이 바뀌면 홈도 바로 다시 그려짐 */
export function useRoutineProgress(kind: RoutineKind) {
  const key = useRoutineSelectionKey(kind)
  const selection = useRoutineSelection(key, kind)
  const routine = useRoutine(kind)
  const selected = selectedRoutines(routineList(kind, selection.custom), selection)
  return { total: selected.length, done: selected.filter(item => routine.done.ids.includes(item.id)).length }
}
