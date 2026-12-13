/**
 * [features/report/components/EmotionRadarChart.tsx] AI 감정 분석 방사형 차트
 * - 감정 6개를 육각형 축으로 놓고, 점수(0~100)만큼 중심에서 멀어지게 점을 찍어 이음
 * - 첫 감정: 연한 점선 / 마지막 감정: 진한 실선 (두 모양을 한 차트에 겹쳐서 변화를 보여줌)
 * - 외부 차트 라이브러리 없이 SVG 로 직접 그림
 */
import { useEffect, useRef, useState } from 'react'
import type { EmotionScores } from '../reportDay'
import type { ReportEmotionId } from '../reportEmotions'
import { EMOTION_BY_ID } from '../reportEmotions'
import styles from './EmotionRadarChart.module.css'

type Props = {
  startScores?: RadarScores
  endScores?: RadarScores
  startLabel?: string
  endLabel?: string
  interactiveTurns?: boolean
  revealFromCenter?: boolean
}

type RadarScores = EmotionScores & { neutral?: number }
type Axis = ReportEmotionId | 'neutral'
// 12시 방향부터 시계 방향으로 놓을 감정 순서
const AXES: readonly Axis[] = ['happy', 'surprise', 'fear', 'disgust', 'sad', 'anger']
const labelOf = (axis: Axis) => axis === 'neutral' ? '중립' : EMOTION_BY_ID[axis].label

// SVG 안에서의 크기 (화면에서는 가로폭에 맞춰 함께 늘어나고 줄어듦)
const WIDTH = 280
const HEIGHT = 250
const CENTER_X = WIDTH / 2
const CENTER_Y = HEIGHT / 2
const RADIUS = 88
const LABEL_GAP = 20 // 축 끝에서 감정 이름까지 거리
const SELECTED_POINT_RADIUS = 4
const POINT_TOOLTIP_WIDTH = 132
const POINT_TOOLTIP_HEIGHT = 24

/** i번째 축에서 중심으로부터 r 만큼 떨어진 점의 좌표 */
function point(index: number, r: number, axisCount: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / axisCount
  return { x: CENTER_X + r * Math.cos(angle), y: CENTER_Y + r * Math.sin(angle) }
}

/** 점수(0~100)를 중심에서의 거리로 바꿈. 범위를 벗어난 값은 0 또는 100으로 맞춤 */
const radiusOf = (score: number) => (RADIUS * Math.min(100, Math.max(0, score))) / 100

/** 점수 목록을 SVG polygon 의 points 글자로 바꿈 (예: "140,60 200,90 ...") */
function toPoints(scores: RadarScores, axes: readonly Axis[]) {
  return axes.map((id, i) => {
    const { x, y } = point(i, radiusOf(scores[id] ?? 0), axes.length)
    return `${x},${y}`
  }).join(' ')
}

/** 화면 낭독기가 읽어 줄 설명 (예: "기쁨 72, 당황 30, ...") */
function describe(scores: RadarScores, axes: readonly Axis[]) {
  return axes.map((id) => `${labelOf(id)} ${scores[id]}`).join(', ')
}

export default function EmotionRadarChart({
  startScores, endScores, startLabel = '첫 감정', endLabel = '마지막 감정', interactiveTurns = false, revealFromCenter = false,
}: Props) {
  const [activePoint, setActivePoint] = useState<Axis | null>(null)
  const [progress, setProgress] = useState(0)
  const chartRef = useRef<SVGSVGElement>(null)
  const tooltipRef = useRef<SVGGElement>(null)
  const animateTurn = interactiveTurns && Boolean(endScores && (startScores || revealFromCenter))
    && typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (!animateTurn) return

    const start = performance.now() + (revealFromCenter ? 260 : 0)
    const duration = revealFromCenter ? 620 : 400
    const tick = (now: number) => {
      const elapsed = Math.min(1, Math.max(0, (now - start) / duration))
      setProgress(1 - (1 - elapsed) ** 3)
      if (elapsed < 1) frame = requestAnimationFrame(tick)
    }
    let frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [animateTurn, revealFromCenter, startScores, endScores])

  useEffect(() => {
    if (activePoint === null) return

    const timeout = window.setTimeout(() => setActivePoint(null), 5000)
    const dismissOutside = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (tooltipRef.current?.contains(target)) return
      if (chartRef.current?.contains(target) && target instanceof Element && target.closest('[data-radar-point]')) return
      setActivePoint(null)
    }
    document.addEventListener('pointerdown', dismissOutside)

    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('pointerdown', dismissOutside)
    }
  }, [activePoint])

  const showNeutral = interactiveTurns
    ? startScores?.neutral !== undefined || endScores?.neutral !== undefined
    : endScores?.neutral !== undefined && (!startScores || startScores.neutral !== undefined)
  const axes = showNeutral
    ? [...AXES, 'neutral' as const] : AXES
  const label = [
    startScores && `${startLabel}: ${describe(startScores, axes)}`,
    endScores && `${endLabel}: ${describe(endScores, axes)}`,
  ].filter(Boolean).join('. ')
  const selectedPoints = interactiveTurns && endScores
    ? axes.flatMap((id, index) => {
      const score = endScores[id]
      return typeof score === 'number' && Number.isFinite(score) ? [{ id, index, score }] : []
    }).sort((a, b) => b.score - a.score)
    : []
  const primaryId = selectedPoints[0]?.id
  const togglePoint = (id: Axis) => setActivePoint((current) => current === id ? null : id)
  const position = ({ id, index, score }: { id: Axis; index: number; score: number }) => {
    if (!animateTurn) return point(index, radiusOf(score), axes.length)
    const previous = revealFromCenter ? 0 : startScores?.[id] ?? 0
    const startRadius = radiusOf(previous)
    const radius = startRadius + (radiusOf(score) - startRadius) * progress
    return point(index, radius, axes.length)
  }
  const turnOutline = interactiveTurns && endScores ? axes.map((id, index) => {
    const { x, y } = position({ id, index, score: endScores[id] ?? 0 })
    return `${x},${y}`
  }).join(' ') : undefined
  const activeRank = selectedPoints.findIndex(({ id }) => id === activePoint)
  const activeEntry = activeRank >= 0 ? selectedPoints[activeRank] : undefined
  const activePosition = activeEntry ? position(activeEntry) : undefined
  const tooltipText = activeEntry ? `${activeRank + 1}순위 · ${labelOf(activeEntry.id)} · ${activeEntry.score}%` : ''
  const tooltipX = activePosition
    ? Math.max(4, Math.min(WIDTH - POINT_TOOLTIP_WIDTH - 4, activePosition.x - POINT_TOOLTIP_WIDTH / 2))
    : 0
  const tooltipY = activePosition
    ? Math.min(HEIGHT - POINT_TOOLTIP_HEIGHT - 4, activePosition.y + SELECTED_POINT_RADIUS + 7)
    : 0

  return (
    <div className={styles.wrap}>
      {!interactiveTurns && (
        <div className={styles.legend} aria-hidden="true">
          {startScores && <span className={styles.legendItem}><i className={styles.lineStart} />{startLabel}</span>}
          {endScores && <span className={styles.legendItem}><i className={styles.lineEnd} />{endLabel}</span>}
        </div>
      )}
      <svg ref={chartRef} className={styles.chart} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role={interactiveTurns ? undefined : 'img'} aria-label={interactiveTurns ? undefined : label}>
        {/* 배경 육각형 4겹 (25, 50, 75, 100점 위치) */}
        {[0.25, 0.5, 0.75, 1].map((step) => (
          <polygon
            key={step}
            className={styles.grid}
            points={axes.map((_, i) => {
              const { x, y } = point(i, RADIUS * step, axes.length)
              return `${x},${y}`
            }).join(' ')}
          />
        ))}
        {/* 중심에서 각 감정으로 뻗는 축 */}
        {axes.map((id, i) => {
          const { x, y } = point(i, RADIUS, axes.length)
          return <line key={id} className={styles.grid} x1={CENTER_X} y1={CENTER_Y} x2={x} y2={y} />
        })}

        {!interactiveTurns && (
          <g className={styles.revealSummary}>
            {startScores && <polygon className={styles.start} points={toPoints(startScores, axes)} />}
            {endScores && (
              <>
                <polygon className={styles.end} points={toPoints(endScores, axes)} />
                {axes.map((id, i) => {
                  const { x, y } = point(i, radiusOf(endScores[id] ?? 0), axes.length)
                  return <circle key={id} className={styles.endDot} cx={x} cy={y} r={3.5} />
                })}
              </>
            )}
          </g>
        )}
        {turnOutline && <polygon className={styles.end} points={turnOutline} />}
        {[...selectedPoints].reverse().map((entry, index) => {
          const { x, y } = position(entry)
          const pointLabel = `${selectedPoints.length - index}순위, ${labelOf(entry.id)}, ${entry.score}%`
          return (
            <g
              key={entry.id}
              role="button"
              data-radar-point
              tabIndex={0}
              aria-label={pointLabel}
              aria-pressed={activePoint === entry.id}
              className={styles.pointButton}
              onClick={() => togglePoint(entry.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  togglePoint(entry.id)
                }
              }}
            >
              <circle className={styles.pointHitArea} cx={x} cy={y} r={15} />
              {entry.id === primaryId && (
                <>
                  <circle className={styles.primaryPulse} cx={x} cy={y} r={7} />
                  <circle className={`${styles.primaryPulse} ${styles.primaryPulseDelayed}`} cx={x} cy={y} r={7} />
                </>
              )}
              <circle className={styles.selectedPoint} cx={x} cy={y} r={entry.id === primaryId ? SELECTED_POINT_RADIUS : 3} />
            </g>
          )
        })}

        {/* 감정 이름 */}
        {axes.map((id, i) => {
          const { x, y } = point(i, RADIUS + LABEL_GAP, axes.length)
          const selectable = selectedPoints.some((entry) => entry.id === id)
          return (
            <text key={id} className={`${styles.axisLabel} ${selectable ? styles.pointButton : ''}`} x={x} y={y} textAnchor="middle" dominantBaseline="middle"
              data-radar-point={selectable ? '' : undefined} onClick={selectable ? () => togglePoint(id) : undefined}>
              {labelOf(id)}
            </text>
          )
        })}
        {activePosition && (
          <g ref={tooltipRef} className={styles.pointTooltip} aria-hidden="true">
            <rect x={tooltipX} y={tooltipY} width={POINT_TOOLTIP_WIDTH} height={POINT_TOOLTIP_HEIGHT} rx={5} />
            <text x={tooltipX + POINT_TOOLTIP_WIDTH / 2} y={tooltipY + POINT_TOOLTIP_HEIGHT / 2} textAnchor="middle" dominantBaseline="central">
              {tooltipText}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}
