/**
 * [store/sleepPlan.ts] 취침/기상 시간 (임시 전역 상태)
 * - 설문 '취침/기상 시간', 메인 홈 '시간 변경', 설정 '취침 시간·기상 시간'에서 저장하고 같은 값을 읽음
 * - 취침 30분 전 취침 루틴 자동 열기(features/routine/BedtimeRoutineWatcher)도 이 값을 사용
 * - 'HH:MM' 24시간 형식 (예: '23:30'). 이 기기의 localStorage 에 기억 (없으면 23:30 / 07:00)
 * - TODO: 서버 사용자 정보 연결 후 교체
 */
import { useSyncExternalStore } from 'react'

// (예전 '알림 · 알람 예외 설정(공휴일 · 1회 건너뛰기)'은 v3 에서 빠져서 코드도 지움)
export type SleepPlan = { bed: string; wake: string; bedDays?: string[]; wakeDays?: string[]; selectedDays?: number[] }

const STORAGE_KEY = 'onbam.sleepPlan'
const DEFAULT_PLAN: SleepPlan = { bed: '23:30', wake: '07:00' }
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/
function validDays(days: unknown): days is string[] {
  return Array.isArray(days) && days.length === 7 && days.every(day => typeof day === 'string' && CLOCK.test(day))
}
function validSelection(days: unknown): days is number[] {
  return Array.isArray(days) && days.length > 0 && days.length <= 7
    && days.every(day => Number.isInteger(day) && day >= 0 && day < 7)
    && new Set(days).size === days.length
}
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
    const parsed = raw ? (JSON.parse(raw) as Partial<SleepPlan> & { exceptions?: unknown }) : null
    // 예전에 저장된 예외 설정(exceptions)은 읽지 않고 버림
    const { exceptions: _oldExceptions, ...saved } = parsed ?? {}
    void _oldExceptions
    if (parsed && CLOCK.test(saved.bed ?? '') && CLOCK.test(saved.wake ?? '')) {
      plan = {
        ...saved,
        bed: saved.bed!,
        wake: saved.wake!,
        bedDays: validDays(saved.bedDays) ? saved.bedDays : undefined,
        wakeDays: validDays(saved.wakeDays) ? saved.wakeDays : undefined,
        selectedDays: validSelection(saved.selectedDays) ? saved.selectedDays : undefined,
      }
    }
  } catch {
    // 잘못 저장된 값이면 기본값
  }
  cached = { raw, plan }
  return plan
}

export function setSleepPlan(plan: SleepPlan) {
  const previous = getSleepPlan()
  if (!CLOCK.test(plan.bed) || !CLOCK.test(plan.wake)) return
  if (plan.bedDays !== undefined && !validDays(plan.bedDays)) return
  if (plan.wakeDays !== undefined && !validDays(plan.wakeDays)) return
  if (plan.selectedDays !== undefined && !validSelection(plan.selectedDays)) return
  plan = {
    ...previous,
    ...plan,
    bedDays: plan.bedDays ?? (plan.bed === previous.bed ? previous.bedDays : undefined),
    wakeDays: plan.wakeDays ?? (plan.wake === previous.wake ? previous.wakeDays : undefined),
  }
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

/** 월~일 모든 요일 번호 (0=월 ~ 6=일). 고른 요일(selectedDays)을 저장한 적 없으면 모든 요일에 알람 */
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

/**
 * 알람·서버에 보낼 요일별 시간: 고른 요일(selectedDays)만 시간을 남기고 나머지는 null (null = 그 요일 알람 없음)
 * - 예: 월~수만 고름 → ['23:40','23:40','23:40',null,null,null,null]
 * - 기기에는 7칸 시간을 그대로 두고(루틴 하루 계산 등에 사용), 보낼 때만 이 함수로 바꿈
 */
export function alarmDays(times: string[], selectedDays: number[] = ALL_DAYS): (string | null)[] {
  return times.map((time, index) => (selectedDays.includes(index) ? time : null))
}

/** '23:30' → '오후 11:30' */
export function formatClockKo(clock: string) {
  const [h, m] = clock.split(':').map(Number)
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${h < 12 ? '오전' : '오후'} ${hour12}:${String(m).padStart(2, '0')}`
}
