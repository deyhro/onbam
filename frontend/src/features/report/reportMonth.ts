import { toDateKey } from '../../store/sleepScore'
import { octoberReportExample } from './octoberReportExample'
import { novemberReportExample } from './novemberReportExample'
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

function fixedExampleScore(dateKey: string) {
  let hash = 0
  for (const character of dateKey) hash = (hash * 31 + character.charCodeAt(0)) >>> 0
  return 55 + hash % 41
}

export function reportDay(
  date: Date,
  actualRecords: ReadonlyMap<string, ReportRecord>,
  today: Date,
  includeExamples: boolean,
) {
  const key = toDateKey(date)
  if (date > today) return resolveReportDay(date)

  const actual = actualRecords.get(key)
  if (!includeExamples) return resolveReportDay(date, actual)

  const isOctober = key.startsWith('2026-10-')
  const isNovember = key.startsWith('2026-11-')
  const example = isOctober
    ? octoberReportExample(date.getDate())
    : novemberReportExample(date)
  // Gaps in the fixture months are designated unused days.
  if (!example && (isOctober || isNovember)) return resolveReportDay(date, actual)

  // Derive the same score after midnight, including dates beyond the fixture months.
  const score = example?.score ?? (date >= localDate(2026, 9, 1) ? fixedExampleScore(key) : null)
  return resolveReportDay(date, actual, { ...(key !== toDateKey(today) ? example : undefined), score })
}

export function monthInfo(
  { year, month }: YearMonth,
  actualRecords: ReadonlyMap<string, ReportRecord>,
  today: Date,
  includeExamples: boolean,
) {
  return {
    firstWeekday: localDate(year, month - 1, 1).getDay(),
    records: Array.from({ length: localDate(year, month, 0).getDate() }, (_, index) =>
      reportDay(localDate(year, month - 1, index + 1), actualRecords, today, includeExamples)),
  }
}

export function millisecondsUntilLocalMidnight(now: Date) {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return midnight.getTime() - now.getTime()
}
