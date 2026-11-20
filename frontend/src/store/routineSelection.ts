import { useSyncExternalStore } from 'react'
import type { Routine, RoutineKind } from '../constants/routines'
import { getAccessToken } from '../features/auth/tokenStorage'
import { getRoutine } from './routine'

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

export function saveRoutineOrder(key: string, kind: RoutineKind, orderedIds: string[]) {
  const selection = read(key, kind)
  // Read the current selection so a drag never restores an item removed in another tab.
  const remaining = new Set(selection.selectedIds)
  const selectedIds = [...orderedIds.filter(id => remaining.delete(id)), ...remaining]
  return saveRoutineSelection(key, kind, { ...selection, selectedIds, manualOrder: true })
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

export function useRoutineSelection(key: string, kind: RoutineKind) {
  return useSyncExternalStore(subscribe, () => read(key, kind))
}

export function useRoutineSelectionKey(kind: RoutineKind) {
  return useSyncExternalStore(subscribe, () => selectionKey(kind))
}
