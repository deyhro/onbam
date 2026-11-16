/**
 * [store/sleepPlan.ts] 취침/기상 시간 (임시 전역 상태)
 * - 설문 '취침/기상 시간', 메인 홈 '시간 변경', 설정 '취침 시간·기상 시간'에서 저장하고 같은 값을 읽음
 * - 취침 30분 전 취침 루틴 자동 열기(features/routine/BedtimeRoutineWatcher)도 이 값을 사용
 * - 'HH:MM' 24시간 형식 (예: '23:30'). 이 기기의 localStorage 에 기억 (없으면 23:30 / 07:00)
 * - TODO: 서버 사용자 정보 연결 후 교체
 */
import { useSyncExternalStore } from 'react'

export type SleepPlan = { bed: string; wake: string }

const STORAGE_KEY = 'onbam.sleepPlan'
const DEFAULT_PLAN: SleepPlan = { bed: '23:30', wake: '07:00' }
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/
const listeners = new Set<() => void>()
let cached: { raw: string | null; plan: SleepPlan } | null = null

function readRaw() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function getSleepPlan(): SleepPlan {
  const raw = readRaw()
  if (cached && cached.raw === raw) return cached.plan // 같은 값이면 같은 객체 (useSyncExternalStore)
  let plan = DEFAULT_PLAN
  try {
    const saved = raw ? (JSON.parse(raw) as Partial<SleepPlan>) : null
    if (saved && CLOCK.test(saved.bed ?? '') && CLOCK.test(saved.wake ?? '')) plan = { bed: saved.bed!, wake: saved.wake! }
  } catch {
    // 잘못 저장된 값이면 기본값
  }
  cached = { raw, plan }
  return plan
}

export function setSleepPlan(plan: SleepPlan) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
  } catch {
    cached = { raw: null, plan } // 저장이 막혀 있어도 이번 실행 동안은 바뀐 값 사용
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSleepPlan() {
  return useSyncExternalStore(subscribe, getSleepPlan)
}

/** '23:30' → '오후 11:30' */
export function formatClockKo(clock: string) {
  const [h, m] = clock.split(':').map(Number)
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${h < 12 ? '오전' : '오후'} ${hour12}:${String(m).padStart(2, '0')}`
}
