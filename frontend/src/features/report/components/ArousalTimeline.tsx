import { useId } from 'react'
import type { EmotionTurn } from '../reportDay'
import styles from './ArousalTimeline.module.css'

const LEFT = 48
const RIGHT = 310
const TOP = 12
const BOTTOM = 174
const CHART_HEIGHT = BOTTOM + 34
const X_LABEL_Y = BOTTOM + 23
const MIDDLE = (LEFT + RIGHT) / 2
const y = (score: number) => BOTTOM - (BOTTOM - TOP) * score / 100
const EMA_ALPHA = 0.3
const TREND_RED = '#FF5252'
const TREND_GREEN = '#50C878'
const FALLING_TREND_COLORS = [TREND_RED, '#FF963F', '#FFD54F', TREND_GREEN]
const LOW_TREND_THRESHOLD = 25
// The chatbot's base arousal scores, scaled to weights between 0 and 1.
const NEGATIVE_WEIGHTS = [
  ['anger', 0.8], ['fear', 0.75], ['surprise', 0.7], ['disgust', 0.58], ['sad', 0.48],
] as const
const formatScore = (score: number) => Math.round(score * 10) / 10

export default function ArousalTimeline({ turns, open }: { turns: readonly EmotionTurn[]; open: boolean }) {
  const titleId = useId()
  const trendGradientId = `${titleId}-trend`
  const lowTrendClipId = `${titleId}-low-trend`
  const revealClipId = `${titleId}-reveal`
  let previousTrend: number | null = null
  const points = turns.map(({ scores }, index) => {
    const weighted = NEGATIVE_WEIGHTS.flatMap(([emotion, weight]) => {
      const score = scores?.[emotion]
      return typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 100
        ? [score * weight]
        : []
    })
    if (weighted.length === 0) {
      previousTrend = null
      return null
    }
    const score = Math.max(...weighted)
    const trend: number = previousTrend === null ? score : EMA_ALPHA * score + (1 - EMA_ALPHA) * previousTrend
    previousTrend = trend
    const x = turns.length === 1 ? LEFT : LEFT + (RIGHT - LEFT) * index / (turns.length - 1)
    return { x, score, trend }
  })
  const recordedPoints = points.filter(point => point !== null)
  const first = recordedPoints[0]
  const last = recordedPoints.at(-1)
  const hasEnoughData = recordedPoints.length >= 2
  const firstX = first?.x ?? LEFT
  const lastX = last?.x ?? RIGHT
  const change = first && last ? last.trend - first.trend : 0
  const trendColors = change < -1e-9 ? FALLING_TREND_COLORS
    : change > 1e-9 ? [...FALLING_TREND_COLORS].reverse()
      : [TREND_GREEN, TREND_GREEN]
  const legendColor = recordedPoints.every(point => point.trend < LOW_TREND_THRESHOLD)
    ? TREND_GREEN
    : `linear-gradient(to right, ${trendColors.join(', ')})`

  const paths = (field: 'score' | 'trend') => points.map((point, index) => {
    if (!point) return ''
    return `${points[index - 1] ? 'L' : 'M'}${point.x} ${y(point[field])}`
  }).join(' ')
  const trendPath = paths('trend')
  const lowTrendBoundary = y(LOW_TREND_THRESHOLD)

  return (
    <figure className={styles.figure} aria-labelledby={titleId}>
      <figcaption id={titleId}>마음 흐름</figcaption>
      {hasEnoughData && (
        <div className={styles.legend}>
          <span><i className={styles.legendPoint} aria-hidden="true" />말할 때마다</span>
          <span><i className={styles.legendLine} style={{ background: legendColor }} aria-hidden="true" />대화 전체</span>
        </div>
      )}
      <div className={styles.plot}>
        <svg className={hasEnoughData ? styles.chart : `${styles.chart} ${styles.blurred}`} viewBox={`0 0 330 ${CHART_HEIGHT}`} role="img" aria-hidden={!hasEnoughData} aria-label="사용자 발화 순서별 마음 흐름, 차분함에서 흔들림까지">
          <defs>
            <linearGradient id={trendGradientId} gradientUnits="userSpaceOnUse" x1={firstX} x2={firstX === lastX ? RIGHT : lastX} y1="0" y2="0">
              {trendColors.map((color, index) => (
                <stop key={index} offset={index / (trendColors.length - 1)} stopColor={color} />
              ))}
            </linearGradient>
            <clipPath id={lowTrendClipId}>
              <rect x="0" y={lowTrendBoundary} width="330" height={CHART_HEIGHT - lowTrendBoundary} />
            </clipPath>
            <clipPath id={revealClipId}>
              <rect width="330" height={CHART_HEIGHT} className={open && hasEnoughData ? styles.reveal : undefined} />
            </clipPath>
          </defs>
          <desc>{points.map((point, index) => point && `${index + 1}번째 발화 ${formatScore(point.score)}점, 추세 ${formatScore(point.trend)}점`).filter(Boolean).join('; ')}</desc>
          {[0, 25, 50, 75, 100].map(tick => (
            <g key={tick}>
              <line x1={LEFT} x2={RIGHT} y1={y(tick)} y2={y(tick)} className={styles.grid} />
              {(tick === 0 || tick === 100) && (
                <text x={LEFT - 8} y={y(tick)} dy=".35em" textAnchor="end">
                  {tick === 0 ? '차분함' : '흔들림'}
                </text>
              )}
            </g>
          ))}
          <g clipPath={`url(#${revealClipId})`}>
            <path d={paths('score')} className={styles.scoreLine} />
            {points.map((point, index) => point && (
              <circle key={index} cx={point.x} cy={y(point.score)} r="3" className={styles.point}>
                <title>{`${index + 1}번째 발화 · 부정 감정 각성도 ${formatScore(point.score)}점`}</title>
              </circle>
            ))}
            <path d={trendPath} className={styles.line} stroke={`url(#${trendGradientId})`} />
            <path d={trendPath} className={styles.line} stroke={TREND_GREEN} clipPath={`url(#${lowTrendClipId})`} />
          </g>
          <text x={LEFT} y={X_LABEL_Y} textAnchor="start">대화 시작</text>
          <text x={MIDDLE} y={X_LABEL_Y} textAnchor="middle">대화 중</text>
          <text x={RIGHT} y={X_LABEL_Y} textAnchor="end">대화 끝</text>
        </svg>
        {!hasEnoughData && <p className={styles.empty}>대화 데이터가 부족해요</p>}
      </div>
    </figure>
  )
}
