/**
 * [features/report/components/EmotionSleepChart.tsx] 감정과 수면 만족도 복합 차트
 * - 차트 하나에 막대(주별 평균 수면 만족도, 점)와 선(주별 긍정 감정 비율, %)을 함께 그림
 * - 두 값 모두 0~100 이라 세로축 하나를 같이 씀
 * - 선 위의 점 색 = 그 주에 가장 많았던 감정
 * - SVG 로 그림. 색은 CSS 변수라 다크 모드 자동 대응
 */
import { useState } from 'react'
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
  const [selectedWeek, setSelectedWeek] = useState<WeekPoint | null>(null)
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
  const selectedIndex = selectedWeek ? weeks.indexOf(selectedWeek) : -1
  const tooltipWidth = 120
  const tooltipHeight = 20
  const tooltipX = Math.max(4, Math.min(W - tooltipWidth - 4, x(selectedIndex) - tooltipWidth / 2))
  const pointY = y(selectedWeek?.positive ?? 0)
  const tooltipY = pointY >= tooltipHeight + 12 ? pointY - tooltipHeight - 8 : pointY + 8

  return (
    <div className={styles.wrap}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.chart}
        role="group"
        onClick={() => setSelectedWeek(null)}
        aria-label={`주별 평균 수면 만족도와 긍정 감정 비율: ${weeks
          .map((w) => {
            const sleep = w.sleep === null ? '수면 기록 없음' : `수면 ${w.sleep}점`
            const positive = w.positive === null ? '' : `, 긍정 감정 ${w.positive}%`
            const top = w.top === null ? '' : `, 최빈 감정 ${EMOTION_BY_ID[w.top].label}`
            return `${w.label} ${sleep}${positive}${top}`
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
          <g
            key={w.label}
            role="button"
            tabIndex={0}
            aria-label={`${w.label}: 긍정 감정 비율 ${w.positive}%`}
            aria-pressed={selectedIndex === i}
            style={{ cursor: 'pointer' }}
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setSelectedWeek(w)
            }}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') {
                setSelectedWeek((current) => current === w ? null : current)
              }
            }}
            onPointerUp={(event) => {
              if (event.pointerType === 'touch' || event.pointerType === 'pen') setSelectedWeek(w)
            }}
            onClick={(event) => {
              event.stopPropagation()
              if (event.detail === 0) setSelectedWeek(w)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                setSelectedWeek(w)
              }
              if (event.key === 'Escape') setSelectedWeek(null)
            }}
          >
            <circle cx={x(i)} cy={y(w.positive)} r={11} fill="transparent" />
            <circle cx={x(i)} cy={y(w.positive)} r={4.5} fill={EMOTION_BY_ID[w.top].color} stroke="#fff" strokeWidth={1} />
          </g>
        ))}
        {selectedIndex >= 0 && selectedWeek && (
          <g transform={`translate(${tooltipX} ${tooltipY})`} pointerEvents="none" aria-hidden="true">
            <rect width={tooltipWidth} height={tooltipHeight} rx={5} fill="var(--color-surface)" stroke="var(--color-border)" />
            <text x={tooltipWidth / 2} y={14} textAnchor="middle" className={styles.value} style={{ fill: 'var(--color-report-fill)' }}>
              {selectedWeek.label}: 긍정 감정 비율 {selectedWeek.positive}%
            </text>
          </g>
        )}
      </svg>

      <div className={styles.legend}>
        <div className={styles.legendRow}>
          <span className={styles.legendItem}>
            <span className={styles.barSwatch} aria-hidden="true" />
            수면 만족도 (점)
          </span>
          <span className={styles.legendItem}>
            <span className={styles.lineSwatch} aria-hidden="true" />
            긍정 감정 비율 (%)
          </span>
        </div>
        <span className={styles.legendItem}>
          <span className={styles.dotSwatch} style={{ background: EMOTION_BY_ID.happy.color }} aria-hidden="true" />
          점 색: 해당 주의 최빈 감정
        </span>
      </div>
    </div>
  )
}
