import { useEffect, useState } from 'react'
import type { EmotionTurn } from '../reportDay'
import EmotionRadarChart from './EmotionRadarChart'
import styles from './EmotionRadarChart.module.css'

export default function EmotionTurnRadar({ turns, open }: { turns: readonly EmotionTurn[]; open: boolean }) {
  const [selection, setSelection] = useState<{ index: number; fromIndex?: number }>({ index: 0 })
  useEffect(() => {
    if (!open) setSelection((current) => current.index === 0 && current.fromIndex === undefined ? current : { index: 0 })
  }, [open])
  const turnIndex = Math.min(selection.index, turns.length - 1)
  const current = turns[turnIndex]
  if (!current) return null
  const previous = selection.fromIndex === undefined ? undefined : turns[selection.fromIndex]
  const selectTurn = (index: number) => setSelection({ index, fromIndex: turnIndex })
  return (
    <div className={styles.turnView}>
      <div className={styles.turnNavigation}>
        <button type="button" aria-label="이전 채팅 보기" disabled={turnIndex === 0} onClick={() => selectTurn(turnIndex - 1)}>‹</button>
        <div className={styles.turnInfo} aria-live="polite">
          <span>{turnIndex + 1} / {turns.length}번째 채팅</span>
          <p>{current.preview}</p>
        </div>
        <button type="button" aria-label="다음 채팅 보기" disabled={turnIndex === turns.length - 1} onClick={() => selectTurn(turnIndex + 1)}>›</button>
      </div>
      <EmotionRadarChart
        key={`${turnIndex}:${open}`}
        startScores={previous?.scores} endScores={current.scores}
        interactiveTurns
        revealFromCenter={open && selection.fromIndex === undefined}
      />
    </div>
  )
}
