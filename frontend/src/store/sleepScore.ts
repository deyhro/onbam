/**
 * [store/sleepScore.ts] 마지막 수면 만족도 점수와 검사한 날짜 (임시 전역 상태)
 * - 수면 만족도 조사에서 '제출하기'를 누르면 점수와 그날 날짜를 저장하고,
 *   메인 홈에서 읽어 별 하늘과 "N월 N일 수면 만족도" 로 보여줌
 * - 이 기기의 localStorage 에 기억 (저장이 막혀 있거나 아직 없으면 예시 점수·오늘 날짜 사용)
 * - TODO: 서버의 수면 기록 연결 후 교체
 */
import { useMemo, useSyncExternalStore } from 'react'
import { getAccessToken } from '../features/auth/tokenStorage'

const STORAGE_KEY = 'onbam.sleepScore.v2'
const DEFAULT_SCORE = 78 // 예시 점수
const listeners = new Set<() => void>()

export type SleepScore = {
  score: number
  date: string // 검사한 날짜 'YYYY-MM-DD'
}

export function toDateKey(d: Date) {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

function accountDailyPrefix(): string | null {
  // JWT의 회원 번호로 기기 내 기록을 구분한다. 인증 검증은 서버가 담당한다.
  try {
    const payload = getAccessToken()?.split('.')[1]
    if (!payload) return null
    const { sub } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof sub === 'string' && /^\d+$/.test(sub) ? `${STORAGE_KEY}.daily.${sub}.` : null
  } catch {
    return null
  }
}

function parseDailyScore(raw: string | null): number | null {
  if (!raw?.trim()) return null
  const score = Number(raw)
  return Number.isInteger(score) && score >= 0 && score <= 100 ? score : null
}

export function readDailySleepHistory(): SleepScore[] {
  const prefix = accountDailyPrefix()
  if (!prefix) return []
  try {
    const history: SleepScore[] = []
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key?.startsWith(prefix)) continue
      const score = parseDailyScore(localStorage.getItem(key))
      if (score !== null) history.push({ date: key.slice(prefix.length), score })
    }
    return history
  } catch {
    return []
  }
}

export function readDailySleepScore(date: string): { score: number | null; error: boolean } {
  const prefix = accountDailyPrefix()
  if (!prefix) return { score: null, error: false }
  try {
    const raw = localStorage.getItem(prefix + date)
    const score = parseDailyScore(raw)
    return { score, error: raw !== null && score === null }
  } catch {
    return { score: null, error: true }
  }
}

/** useSyncExternalStore 는 같은 값이면 같은 결과를 돌려줘야 해서 저장된 문자열 그대로 읽음 */
function readRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function parse(raw: string | null): SleepScore {
  try {
    const v = raw ? (JSON.parse(raw) as SleepScore) : null
    if (v && Number.isFinite(v.score) && typeof v.date === 'string') return v
  } catch {
    // 형식이 깨졌으면 예시 값 사용
  }
  return { score: DEFAULT_SCORE, date: toDateKey(new Date()) }
}

export function setSleepScore(score: number, date = new Date()) {
  const dateKey = toDateKey(date)
  const dailyPrefix = accountDailyPrefix()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ score, date: dateKey }))
    if (dailyPrefix) localStorage.setItem(dailyPrefix + dateKey, String(score))
  } catch {
    // 저장이 막혀 있어도 앱은 그대로 동작
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useSleepScore(): SleepScore {
  const raw = useSyncExternalStore(subscribe, readRaw)
  return useMemo(() => parse(raw), [raw])
}

/** 'YYYY-MM-DD' → 'N월 N일' */
export function formatScoreDate(date: string) {
  const [, m, d] = date.split('-').map(Number)
  return `${m}월 ${d}일`
}
