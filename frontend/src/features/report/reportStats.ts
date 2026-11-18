import type { EmotionId } from '../../constants/emotions'
import type { WeekPoint } from './components/EmotionSleepChart'
import type { ReportDay } from './reportDay'
import { isReportEmotion, REPORT_EMOTIONS } from './reportEmotions'

const POSITIVE: EmotionId[] = ['happy', 'surprise']

/** 달력 줄(일~토) 단위로 주별 평균 수면 만족도·긍정 감정 비율·가장 많았던 감정 계산 */
export function weeklyPoints(records: ReportDay[], firstWeekday: number): WeekPoint[] {
  const weeks: WeekPoint[] = []
  for (let start = 0, w = 1; start < records.length; w++) {
    const end = w === 1 ? 7 - firstWeekday : start + 7
    const week = records.slice(start, end)
    const emotions = week.map(({ emotion }) => emotion).filter(isReportEmotion)
    // Calendar days are chronological and contain the latest completed conversation for each date.
    const actualEmotions = week.filter(({ source }) => source === 'actual')
      .map(({ emotion }) => emotion).filter(isReportEmotion)
    // Example-only weeks still show markers in the development report.
    const markerEmotions = (actualEmotions.length ? actualEmotions : [...emotions]).reverse()
    const scores = week.map(({ score }) => score).filter((s): s is number => s !== null)
    const count = (id: EmotionId) => markerEmotions.filter((e) => e === id).length
    const top = markerEmotions.length
      ? markerEmotions.reduce((a, b) => (count(b) > count(a) ? b : a))
      : null
    weeks.push({
      label: `${w}주`,
      sleep: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      positive: emotions.length ? Math.round((emotions.filter((e) => POSITIVE.includes(e)).length / emotions.length) * 100) : null,
      top,
    })
    start = end
  }
  return weeks
}

export function countReportEmotions(records: ReportDay[]) {
  return REPORT_EMOTIONS.map((emotion) => ({
    ...emotion,
    count: records.filter((day) => day.emotion === emotion.id).length,
  }))
}
