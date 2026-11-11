/**
 * [features/onboarding/sleepTime.ts] 취침/기상 시간 계산 함수
 * - Time: 시간 휠(TimeWheel)의 값. 오전/오후(ap), 시(h), 분(m) 각각 목록의 순번(index)
 * - formatDuration: 취침~기상 사이 시간, toClock/fromClock: '23:30' 형식과 변환
 */
export type Time = { ap: number; h: number; m: number }

/** 자정부터 몇 분인지 */
function toMinutes(t: Time) {
  return t.ap * 720 + ((t.h + 1) % 12) * 60 + t.m * 5
}

/** 취침~기상 사이 시간 (예: '7시간 30분') */
export function formatDuration(bed: Time, wake: Time) {
  const d = (((toMinutes(wake) - toMinutes(bed)) % 1440) + 1440) % 1440
  return `${Math.floor(d / 60)}시간${d % 60 ? ` ${d % 60}분` : ''}`
}

/** Time → '23:30' */
export function toClock(t: Time) {
  const minutes = toMinutes(t)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** '23:30' → Time (분은 5분 단위로 내림) */
export function fromClock(clock: string): Time {
  const [hh, mm] = clock.split(':').map(Number)
  const hour12 = hh % 12 === 0 ? 12 : hh % 12
  return { ap: hh >= 12 ? 1 : 0, h: hour12 - 1, m: Math.floor(mm / 5) }
}
