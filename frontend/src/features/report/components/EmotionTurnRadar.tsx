import { useState } from 'react'
import type { EmotionTurn } from '../reportDay'
import { EMOTION_BY_ID, type ReportEmotionId } from '../reportEmotions'
import EmotionRadarChart from './EmotionRadarChart'
import styles from './EmotionRadarChart.module.css'

export default function EmotionTurnRadar({ turns }: { turns: readonly EmotionTurn[] }) {
  const [selection, setSelection] = useState<{ index: number; fromIndex?: number }>({ index: 0 })
  const turnIndex = Math.min(selection.index, turns.length - 1)
  const current = turns[turnIndex]
  if (!current) return null
  const previous = selection.fromIndex === undefined ? undefined : turns[selection.fromIndex]
  const selectTurn = (index: number) => setSelection({ index, fromIndex: turnIndex })
  const topScores = Object.entries(current.scores)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([emotion, score]) => `${emotion === 'neutral' ? '중립/일상' : EMOTION_BY_ID[emotion as ReportEmotionId].label} ${score}%`)

  return (
    <div className={styles.turnView}>
      <div className={styles.turnNavigation}>
        <button type="button" aria-label="이전 발화 보기" disabled={turnIndex === 0} onClick={() => selectTurn(turnIndex - 1)}>‹</button>
        <div className={styles.turnInfo} aria-live="polite">
          <span>{turnIndex + 1} / {turns.length}번째 발화</span>
          <p>{current.preview}</p>
        </div>
        <button type="button" aria-label="다음 발화 보기" disabled={turnIndex === turns.length - 1} onClick={() => selectTurn(turnIndex + 1)}>›</button>
      </div>
      <EmotionRadarChart
        key={turnIndex}
        startScores={previous?.scores} endScores={current.scores}
        endLabel="선택한 발화"
        topTwoPointsOnly
      />
      <div className={styles.turnScores}>{topScores.join(' · ')}</div>
    </div>
  )
}
