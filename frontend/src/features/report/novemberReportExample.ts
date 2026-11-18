import type { ReportEmotionId } from './reportEmotions'

// November 1–30, indexed by the local day of the month.
const days: ReadonlyArray<readonly [ReportEmotionId, number] | null> = [
  ['happy', 83], ['fear', 66], null, ['happy', 89], ['surprise', 74],
  ['disgust', 63], ['happy', 92], null, ['fear', 71], ['happy', 85],
  ['sad', 62], null, ['happy', 94], ['disgust', 68], ['anger', 55],
  null, ['fear', 73], ['sad', 64], ['happy', 90], ['surprise', 76],
  ['disgust', 61], ['happy', 95], ['anger', 57], ['sad', 69], ['fear', 72],
  ['happy', 88], ['disgust', 65], ['surprise', 78], ['happy', 91], ['sad', 67],
]

export function novemberReportExample(date: Date, today: Date) {
  if (date.getFullYear() !== 2026 || date.getMonth() !== 10 || date > today) return undefined
  const example = days[date.getDate() - 1]
  if (!example) return undefined
  const [emotion, score] = example
  return { emotion, score }
}
