/**
 * [features/report/reportMonth.ts] 리포트 달력 계산 (월 이동, 하루치 기록, 한 달 날짜 목록)
 * - 실제 기록만 씀 (가짜 예시 기록 없음). 오늘 이후 날짜는 빈 하루
 */
import { toDateKey } from '../../store/sleepScore'
import { resolveReportDay, type ReportRecord } from './reportDay'

export type YearMonth = { year: number; month: number }

function localDate(year: number, monthIndex: number, day: number) {
  const date = new Date(0)
  date.setHours(0, 0, 0, 0)
  date.setFullYear(year, monthIndex, day)
  return date
}

export function addReportMonth({ year, month }: YearMonth, direction: -1 | 1): YearMonth {
  const date = localDate(year, month - 1 + direction, 1)
  return { year: date.getFullYear(), month: date.getMonth() + 1 }
}

/** 그날의 리포트 (실제 기록). 오늘 이후는 빈 하루 */
export function reportDay(date: Date, actualRecords: ReadonlyMap<string, ReportRecord>, today: Date) {
  if (date > today) return resolveReportDay(date)
  return resolveReportDay(date, actualRecords.get(toDateKey(date)))
}

export function monthInfo({ year, month }: YearMonth, actualRecords: ReadonlyMap<string, ReportRecord>, today: Date) {
  return {
    firstWeekday: localDate(year, month - 1, 1).getDay(),
    records: Array.from({ length: localDate(year, month, 0).getDate() }, (_, index) =>
      reportDay(localDate(year, month - 1, index + 1), actualRecords, today)),
  }
}

export function millisecondsUntilLocalMidnight(now: Date) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return midnight.getTime() - now.getTime()
}
