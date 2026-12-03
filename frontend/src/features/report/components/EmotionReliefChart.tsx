/**
 * [features/report/components/EmotionReliefChart.tsx] 일일 리포트 '감정 완화' 차트 (12/3 시안)
 * - 0~100 점수 바: 0 = 악화, 100 = 완화. 대화 시작 점수와 끝 점수 사이만 다홍 → 노랑 → 연두로 칠함
 * - 바 위 시작 · 끝 자리에 점수 구간 표정 (25점 단위)
 * - 아래: 'A점에서 B점으로 완화되었어요 / 악화되었어요', 같은 점수면 표정 하나 + 'A점 그대로예요'
 * - 점수: 백엔드 startStabilityScore · endStabilityScore (features/report/api.ts), 없으면 '기록이 없어요'
 */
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

export default function EmotionReliefChart({ conversation }: { conversation: ConversationDetails }) {
  const { startRelief, endRelief } = conversation
  if (startRelief === undefined || endRelief === undefined) return <p className={styles.none}>감정 완화 기록이 없어요.</p>

  const start = clamp(startRelief)
  const end = clamp(endRelief)
  const lo = Math.min(start, end)
  const hi = Math.max(start, end)
  const message = end > start ? '완화되었어요' : end < start ? '악화되었어요' : '그대로예요'

  return (
    <div className={styles.relief}>
      <div className={styles.bar} role="img" aria-label={end === start ? `${start}점 ${message}` : `${start}점에서 ${end}점으로 ${message}`}>
        <div className={styles.fill} style={{ left: `${lo}%`, width: `${hi - lo}%` }} />
        <img src={reliefFace(start)} alt="" className={styles.face} style={{ left: `${start}%` }} />
        {end !== start && <img src={reliefFace(end)} alt="" className={styles.face} style={{ left: `${end}%` }} />}
      </div>
      <p className={styles.text}>
        {end === start ? <><b>{start}점</b> {message}.</> : <><b>{start}점</b>에서 <b>{end}점</b>으로 {message}.</>}
      </p>
    </div>
  )
}
