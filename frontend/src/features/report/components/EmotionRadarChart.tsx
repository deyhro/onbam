/**
 * [features/report/components/EmotionRadarChart.tsx] AI 감정 분석 방사형 차트
 * - 감정 6개를 육각형 축으로 놓고, 점수(0~100)만큼 중심에서 멀어지게 점을 찍어 이음
 * - 첫 감정: 연한 점선 / 마지막 감정: 진한 실선 (두 모양을 한 차트에 겹쳐서 변화를 보여줌)
 * - 외부 차트 라이브러리 없이 SVG 로 직접 그림
 */
import type { EmotionScores } from '../reportDay'
import type { ReportEmotionId } from '../reportEmotions'
import { EMOTION_BY_ID } from '../reportEmotions'
import styles from './EmotionRadarChart.module.css'

type Props = {
  startScores?: EmotionScores
  endScores?: EmotionScores
}

// 12시 방향부터 시계 방향으로 놓을 감정 순서
const AXES: readonly ReportEmotionId[] = ['happy', 'surprise', 'fear', 'disgust', 'sad', 'anger']

// SVG 안에서의 크기 (화면에서는 가로폭에 맞춰 함께 늘어나고 줄어듦)
const WIDTH = 280
const HEIGHT = 250
const CENTER_X = WIDTH / 2
const CENTER_Y = HEIGHT / 2
const RADIUS = 88
const LABEL_GAP = 20 // 축 끝에서 감정 이름까지 거리

/** i번째 축에서 중심으로부터 r 만큼 떨어진 점의 좌표 */
function point(index: number, r: number) {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / AXES.length
  return { x: CENTER_X + r * Math.cos(angle), y: CENTER_Y + r * Math.sin(angle) }
}

/** 점수(0~100)를 중심에서의 거리로 바꿈. 범위를 벗어난 값은 0 또는 100으로 맞춤 */
const radiusOf = (score: number) => (RADIUS * Math.min(100, Math.max(0, score))) / 100

/** 점수 목록을 SVG polygon 의 points 글자로 바꿈 (예: "140,60 200,90 ...") */
function toPoints(scores: EmotionScores) {
  return AXES.map((id, i) => {
    const { x, y } = point(i, radiusOf(scores[id]))
    return `${x},${y}`
  }).join(' ')
}

/** 화면 낭독기가 읽어 줄 설명 (예: "기쁨 72, 당황 30, ...") */
function describe(scores: EmotionScores) {
  return AXES.map((id) => `${EMOTION_BY_ID[id].label} ${scores[id]}`).join(', ')
}

export default function EmotionRadarChart({ startScores, endScores }: Props) {
  const label = [
    startScores && `첫 감정: ${describe(startScores)}`,
    endScores && `마지막 감정: ${describe(endScores)}`,
  ].filter(Boolean).join('. ')

  return (
    <div className={styles.wrap}>
      <div className={styles.legend} aria-hidden="true">
        <span className={styles.legendItem}><i className={styles.lineStart} />첫 감정</span>
        <span className={styles.legendItem}><i className={styles.lineEnd} />마지막 감정</span>
      </div>
      <svg className={styles.chart} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
        {/* 배경 육각형 4겹 (25, 50, 75, 100점 위치) */}
        {[0.25, 0.5, 0.75, 1].map((step) => (
          <polygon
            key={step}
            className={styles.grid}
            points={AXES.map((_, i) => {
              const { x, y } = point(i, RADIUS * step)
              return `${x},${y}`
            }).join(' ')}
          />
        ))}
        {/* 중심에서 각 감정으로 뻗는 축 */}
        {AXES.map((id, i) => {
          const { x, y } = point(i, RADIUS)
          return <line key={id} className={styles.grid} x1={CENTER_X} y1={CENTER_Y} x2={x} y2={y} />
        })}

        {/* 첫 감정 (연한 점선) → 마지막 감정 (진한 실선) 순서로 그려서 진한 선이 위에 오게 함 */}
        {startScores && <polygon className={styles.start} points={toPoints(startScores)} />}
        {endScores && (
          <>
            <polygon className={styles.end} points={toPoints(endScores)} />
            {AXES.map((id, i) => {
              const { x, y } = point(i, radiusOf(endScores[id]))
              return <circle key={id} className={styles.endDot} cx={x} cy={y} r={3.5} />
            })}
          </>
        )}

        {/* 감정 이름 */}
        {AXES.map((id, i) => {
          const { x, y } = point(i, RADIUS + LABEL_GAP)
          return (
            <text key={id} className={styles.axisLabel} x={x} y={y} textAnchor="middle" dominantBaseline="middle">
              {EMOTION_BY_ID[id].label}
            </text>
          )
        })}
      </svg>
    </div>
  )
}
