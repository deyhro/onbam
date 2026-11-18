import { useEffect, useRef } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import { readDailySleepScore, toDateKey } from '../../../store/sleepScore'
import type { ReportDay } from '../reportDay'
import { EMOTION_BY_ID, isReportEmotion, type ReportEmotionId } from '../reportEmotions'
import styles from './DailyReportSheet.module.css'

type Props = {
  day: ReportDay
  isToday: boolean
  onClose: () => void
}

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  day: 'numeric',
  weekday: 'long',
})

function EmotionCard({ id, caption }: { id: ReportEmotionId | null; caption: string }) {
  const emotion = id ? EMOTION_BY_ID[id] : null
  return (
    <div className={styles.emotionCard}>
      <span className={styles.emotionCaption}>{caption}</span>
      <span className={styles.emotionName}>
        {emotion && <span className={styles.emotionDot} style={{ background: emotion.color }} aria-hidden="true" />}
        {emotion?.label ?? '기록 없음'}
      </span>
    </div>
  )
}

export default function DailyReportSheet({ day, isToday, onClose }: Props) {
  const { date, emotion, score, source, isExampleScore, conversation } = day
  const title = isToday ? '오늘의 마음 기록' : '이날의 마음 기록'
  const dateKey = toDateKey(date)
  const { error } = readDailySleepScore(dateKey)
  const start = conversation?.start ?? null
  const keywords = conversation?.keywords?.slice(0, 3)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div onKeyDown={(event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }}>
      <BottomSheet label={title} height="70%" onClose={onClose}>
        <div className={styles.content}>
          <header className={styles.header}>
            <time dateTime={dateKey}>{dateFormat.format(date)}</time>
            <div className={styles.titleRow}>
              <h2 ref={heading} tabIndex={-1}>{title}</h2>
              {(source === 'example' || isExampleScore) && <span className={styles.exampleLabel}>예시</span>}
            </div>
          </header>

          {emotion === null && !conversation && (
            <p className={styles.note}>
              {isToday ? (
                <>
                  아직 오늘의 마음 기록이 없어요.
                  <br />
                  오늘 밤, 밤토리와 이야기를 나눈 후 이곳에 기록이 채워질 거예요.
                </>
              ) : score === null ? '이날은 아직 기록이 없어요.' : '이날은 밤토리와 대화 기록이 없어요.'}
            </p>
          )}
          {(emotion !== null || conversation) && (
            <>
              <section>
                <h3>감정 변화</h3>
                {isReportEmotion(start) || isReportEmotion(emotion) ? (
                  <div className={styles.emotionChange}>
                    <EmotionCard id={isReportEmotion(start) ? start : null} caption="대화 시작" />
                    <span className={styles.emotionArrow} aria-hidden="true">→</span>
                    <EmotionCard id={isReportEmotion(emotion) ? emotion : null} caption="대화 마무리" />
                  </div>
                ) : <p>표시할 감정 변화 기록이 없어요.</p>}
              </section>
              <section>
                <h3>대화 키워드</h3>
                {keywords?.length ? (
                  <ul className={styles.keywords}>
                    {keywords.map((keyword) => <li key={keyword}>#{keyword}</li>)}
                  </ul>
                ) : <p>대화 키워드 기록이 없어요.</p>}
              </section>
              <section>
                <h3>대화 요약</h3>
                <p>{conversation?.summary ?? '대화 요약 기록이 없어요.'}</p>
              </section>
            </>
          )}
          <section>
            <h3>수면 만족도</h3>
            {score === null ? (
              error ? <p role="alert">수면 기록을 불러오지 못했어요.</p> : <p>수면 기록 없음</p>
            ) : (
              <p className={styles.score}>
                <span aria-hidden="true">★</span> {score}점{isExampleScore && ' (예시 데이터)'}
              </p>
            )}
          </section>
        </div>
      </BottomSheet>
    </div>
  )
}
