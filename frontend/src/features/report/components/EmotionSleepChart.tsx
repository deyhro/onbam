/**
 * [features/report/components/EmotionSleepChart.tsx] 감정과 수면 만족도 복합 차트
 * - 차트 하나에 막대(주별 평균 수면 만족도, 점)와 선(주별 긍정 감정 비율, %)을 함께 그림
 * - 두 값 모두 0~100 이라 세로축 하나를 같이 씀
 * - 선 위의 점 색 = 그 주에 가장 많았던 감정
 * - SVG 로 그림. 색은 CSS 변수라 다크 모드 자동 대응
 */
import { EMOTION_BY_ID, type ReportEmotionId } from '../reportEmotions'
import styles from './EmotionSleepChart.module.css'

export type WeekPoint = {
  label: string
  sleep: number | null // 평균 수면 만족도 (0~100)
  positive: number | null // 긍정 감정(기쁨·당황) 비율 (0~100)
  top: ReportEmotionId | null // 가장 많았던 표시 대상 감정
}

const W = 300
const H = 150
const PAD = { top: 16, right: 8, bottom: 22, left: 26 }
const BAR = 22

export default function EmotionSleepChart({ weeks }: { weeks: WeekPoint[] }) {
  const innerW = W - PAD.left - PAD.right
  const innerH = H - PAD.top - PAD.bottom
  const step = innerW / weeks.length
  const x = (i: number) => PAD.left + step * i + step / 2
  const y = (v: number) => PAD.top + innerH * (1 - v / 100)
  const line = weeks.map((w, i) => {
    if (w.positive === null) return ''
    const command = i > 0 && weeks[i - 1].positive !== null ? 'L' : 'M'
    return `${command}${x(i)},${y(w.positive)}`
  }).join(' ')

  return (
    <div className={styles.wrap}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.chart}
        role="img"
        aria-label={`주별 평균 수면 만족도와 긍정 감정 비율: ${weeks
          .map((w) => {
            const sleep = w.sleep === null ? '수면 기록 없음' : `수면 ${w.sleep}점`
            const emotion = w.positive === null || w.top === null
              ? ''
              : `, 긍정 감정 ${w.positive}%, ${EMOTION_BY_ID[w.top].label}`
            return `${w.label} ${sleep}${emotion}`
          })
          .join(' / ')}`}
      >
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} className={styles.grid} />
            <text x={PAD.left - 6} y={y(v) + 3} textAnchor="end" className={styles.axis}>
              {v}
            </text>
          </g>
        ))}

        {weeks.map((w, i) => (
          <g key={w.label}>
            {w.sleep !== null && (
              <>
                <rect x={x(i) - BAR / 2} y={y(w.sleep)} width={BAR} height={y(0) - y(w.sleep)} rx={5} className={styles.bar} />
                <text x={x(i)} y={y(w.sleep) - 4} textAnchor="middle" className={styles.value}>
                  {w.sleep}
                </text>
              </>
            )}
            <text x={x(i)} y={H - 6} textAnchor="middle" className={styles.axis}>
              {w.label}
            </text>
          </g>
        ))}

        <path d={line} className={styles.line} />
        {weeks.map((w, i) => w.positive !== null && w.top !== null && (
          <circle key={w.label} cx={x(i)} cy={y(w.positive)} r={4.5} fill={EMOTION_BY_ID[w.top].color} />
        ))}
      </svg>

      <div className={styles.legend} aria-hidden="true">
        <span className={styles.legendItem}>
          <span className={styles.barSwatch} />
          수면 만족도 (점)
        </span>
        <span className={styles.legendItem}>
          <span className={styles.lineSwatch} />
          긍정 감정 비율 (%)
        </span>
        <span className={styles.legendItem}>점 색 : 가장 많았던 감정</span>
      </div>
    </div>
  )
}
