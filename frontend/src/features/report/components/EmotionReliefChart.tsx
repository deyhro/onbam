/**
 * [features/report/components/EmotionReliefChart.tsx] 일일 리포트 '감정 완화' 차트 (12/3 시안)
 * - 0~100 점수 바: 0 = 악화, 100 = 완화. 바 전체를 왼쪽 끝부터 오른쪽 끝까지 다홍 → 노랑 → 연두로 칠함
 * - 바 위에는 처음·끝 점수 자리에 구간 표정 (25점 단위). 완화·악화가 아니면(유지) 끝 표정 하나만 (두 표정이 겹치지 않게)
 * - 악화 · 유지 · 완화 판정은 AI 서버와 같은 기준 (features/report/emotionRecovery 의 reliefChange, 10점 이상 차이)
 * - 막대 위 화살표: 완화면 오른쪽(›), 악화면 왼쪽(‹), 유지면 화살표 없이 표정만 (12/3 수정)
 *   · 완화: 처음 표정 옆 ~ 끝 표정 옆 / 악화: 끝 표정 옆 ~ 처음 표정 옆 (12/4 수정: 두 표정 사이만 채움)
 *   화살표 간격은 고정(가운데끼리 36px), 그 길이에 들어가는 만큼 개수를 채움
 * - 아래: 'A점에서 B점으로 완화되었어요 / 악화되었어요 / 유지되었어요', 같은 점수면 'A점 그대로예요'
 * - 점수: 백엔드 startStabilityScore · endStabilityScore (features/report/api.ts), 없으면 '기록이 없어요'
 */
import { useEffect, useRef, useState } from 'react'
import { reliefChange } from '../emotionRecovery'
import type { ConversationDetails } from '../reportDay'
import relief0 from '../../../assets/emotions/relief-0.svg'
import relief25 from '../../../assets/emotions/relief-25.svg'
import relief50 from '../../../assets/emotions/relief-50.svg'
import relief75 from '../../../assets/emotions/relief-75.svg'
import styles from './EmotionReliefChart.module.css'

/** 점수 구간별 표정 (Fluent Emoji Color, MIT): 0~24 😣 · 25~49 😟 · 50~74 🙂 · 75~100 😄 */
export const RELIEF_FACES = [
  { min: 0, max: 24, src: relief0 },
  { min: 25, max: 49, src: relief25 },
  { min: 50, max: 74, src: relief50 },
  { min: 75, max: 100, src: relief75 },
] as const

export const reliefFace = (score: number) =>
  RELIEF_FACES.find((f) => score <= f.max)?.src ?? RELIEF_FACES[RELIEF_FACES.length - 1].src

const clamp = (score: number) => Math.round(Math.min(100, Math.max(0, score)))

/** 화살표 하나 너비(6px) + 사이 간격(30px) = 가운데끼리 36px (CSS .arrows 의 gap 과 같은 값) */
const ARROW_WIDTH = 6
const ARROW_GAP = 30

/** 표정 반쪽(14px) + 4px 를 비우고 그 사이에만 화살표 (12/4: 처음 표정 옆 ~ 끝 표정 옆) */
const FACE_SPACE = 18

/** 막대 위 화살표 줄. 화면 폭·글자 크기가 바뀌면 길이를 다시 재서 개수를 맞춤 */
function ReliefArrows({ start, end, up }: { start: number; end: number; up: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [count, setCount] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    // ResizeObserver : 요소 크기가 바뀔 때마다 알려 주는 브라우저 기능
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      setCount(Math.max(0, Math.floor((width + ARROW_GAP) / (ARROW_WIDTH + ARROW_GAP))))
    })
    observer.observe(el)
    return () => observer.disconnect() // 화면에서 사라지면 감시 끝
  }, [])

  // 완화: 왼쪽 = 처음 표정 옆, 오른쪽 = 끝 표정 옆 / 악화: 왼쪽 = 끝 표정 옆, 오른쪽 = 처음 표정 옆
  // (두 표정 사이 자리가 없으면 화살표 0개)
  const from = up ? start : end
  const to = up ? end : start
  const left = `calc(${from}% + ${FACE_SPACE}px)`
  const right = `calc(${100 - to}% + ${FACE_SPACE}px)`

  return (
    <span ref={ref} className={styles.arrows} style={{ left, right }} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <svg key={i} viewBox="0 0 6 10" className={styles.arrow}>
          <polyline points={up ? '1,1 5,5 1,9' : '5,1 1,5 5,9'} />
        </svg>
      ))}
    </span>
  )
}

export default function EmotionReliefChart({ conversation }: { conversation: ConversationDetails }) {
  const { startRelief, endRelief } = conversation
  if (startRelief === undefined || endRelief === undefined) return <p className={styles.none}>감정 완화 기록이 없어요.</p>

  const start = clamp(startRelief)
  const end = clamp(endRelief)
  const change = reliefChange(start, end) // AI 서버와 같은 기준 (10점 이상 차이)
  const message = change === 'better' ? '완화되었어요' : change === 'worse' ? '악화되었어요' : end === start ? '그대로예요' : '유지되었어요'

  return (
    <div className={styles.relief}>
      <div className={styles.bar} role="img" aria-label={end === start ? `${start}점 ${message}` : `${start}점에서 ${end}점으로 ${message}`}>
        {change !== 'same' && <ReliefArrows start={start} end={end} up={change === 'better'} />}
        {change !== 'same' && <img src={reliefFace(start)} alt="" className={styles.face} style={{ left: `${start}%` }} />}
        <img src={reliefFace(end)} alt="" className={styles.face} style={{ left: `${end}%` }} />
      </div>
      <p className={styles.text}>
        {end === start ? <><b>{start}점</b> {message}.</> : <><b>{start}점</b>에서 <b>{end}점</b>으로 {message}.</>}
      </p>
    </div>
  )
}
