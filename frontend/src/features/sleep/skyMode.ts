/**
 * [features/sleep/skyMode.ts] 지금 아침 하늘인지 밤하늘인지
 * - 기상 시간 ~ 취침 3시간 전: 아침 하늘 (MorningSky)
 * - 취침 3시간 전 ~ 기상 시간: 밤하늘 (StarSky)
 *   예) 취침 23:30, 기상 07:00 → 07:00 ~ 20:30 아침, 20:30 ~ 07:00 밤
 * - 취침/기상 시간은 store/sleepPlan ('HH:MM')
 * - useSkyMode: 화면을 켜 둔 채 경계 시각이 지나도 1분 안에 바뀜
 */
import { useEffect, useState } from 'react'
import type { SleepPlan } from '../../store/sleepPlan'

export type SkyMode = 'morning' | 'night'

/** 취침 몇 분 전부터 밤하늘로 바꿀지 */
export const NIGHT_BEFORE_BED_MINUTES = 180

const toMinutes = (clock: string) => {
  const [h, m] = clock.split(':').map(Number)
  return h * 60 + m
}

export function skyModeAt(plan: SleepPlan, now = new Date()): SkyMode {
  const t = now.getHours() * 60 + now.getMinutes()
  const start = toMinutes(plan.wake)
  const end = (((toMinutes(plan.bed) - NIGHT_BEFORE_BED_MINUTES) % 1440) + 1440) % 1440
  if (start === end) return 'morning'
  const inMorning = start < end ? t >= start && t < end : t >= start || t < end // 자정을 넘는 경우
  return inMorning ? 'morning' : 'night'
}

export function useSkyMode(plan: SleepPlan): SkyMode {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [])
  return skyModeAt(plan, now)
}
