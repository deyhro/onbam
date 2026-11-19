/**
 * [features/report/components/DailyReportPanel.tsx] 리포트 화면 아래에 나오는 '이날의 마음 기록'
 * - 캘린더에서 날짜를 누르면 (팝업 대신) 캘린더 아래 빈 공간에 바로 표시
 * - 같은 주의 다른 날짜를 누르면 이 영역의 내용만 그날 것으로 바뀜
 * - 순서: 대화한 밤토리 → 감정 변화(각성도) + 수면 만족도 → 대화 요약 → AI 감정 분석(방사형 차트)
 */
import { BAMTORI_BY_ID } from '../../../constants/bamtori'
import { readDailySleepScore, toDateKey } from '../../../store/sleepScore'
import type { Arousal, ReportDay, Sentiment } from '../reportDay'
import { EMOTION_BY_ID, isReportEmotion } from '../reportEmotions'
import EmotionRadarChart from './EmotionRadarChart'
import styles from './DailyReportPanel.module.css'

type Props = {
  day: ReportDay
  isToday: boolean
}

const AROUSAL_LABEL: Record<Arousal, string> = { high: '높음', low: '낮음' }

/** 감정 변화 카드 안의 감정 하나 (예: '시작 / 불안 / 각성도 높음') */
function EmotionStep({ caption, emotion, arousal, tone }: {
  caption: string
  emotion: string | null
  arousal?: Arousal
  /** 긍정/부정 색. 모델 결과가 있는 '마지막 감정'에만 씀 */
  tone?: Sentiment
}) {
  return (
    <div className={styles.step}>
      <span className={styles.stepCaption}>{caption}</span>
      <span className={`${styles.pill} ${tone ? styles[tone] : ''}`}>{emotion ?? '기록 없음'}</span>
      {arousal && <span className={styles.arousal}>각성도 {AROUSAL_LABEL[arousal]}</span>}
    </div>
  )
}

export default function DailyReportPanel({ day, isToday }: Props) {
  const { date, emotion, score, source, isExampleScore, conversation } = day
  const title = isToday ? '오늘의 마음 기록' : '이날의 마음 기록'
  const { error } = readDailySleepScore(toDateKey(date))
  const start = conversation?.start ?? null
  const keywords = conversation?.keywords?.slice(0, 3)
  const bamtori = conversation?.bamtori ? BAMTORI_BY_ID[conversation.bamtori] : null
  const hasConversation = emotion !== null || conversation !== undefined
  const hasScores = conversation?.startScores !== undefined || conversation?.endScores !== undefined

  return (
    // aria-live: 다른 날짜를 누르면 바뀐 내용을 화면 낭독기가 알려 줌
    <section className={styles.panel} aria-label={title} aria-live="polite">
      <div className={styles.titleRow}>
        <h2 className={styles.title}>{title}</h2>
        {(source === 'example' || isExampleScore) && <span className={styles.exampleLabel}>예시</span>}
      </div>

      {!hasConversation && (
        <p className={`${styles.card} ${styles.note}`}>
          {isToday
            ? '아직 오늘의 마음 기록이 없어요. 오늘 밤, 밤토리와 이야기를 나눈 후 이곳에 기록이 채워질 거예요.'
            : score === null ? '이날은 아직 기록이 없어요.' : '이날은 밤토리와 대화 기록이 없어요.'}
        </p>
      )}

      {/* 1) 대화한 밤토리 */}
      {bamtori && (
        <div className={`${styles.card} ${styles.bamtori}`}>
          <img className={styles.bamtoriImage} src={bamtori.image} alt="" />
          <div className={styles.bamtoriText}>
            <span className={styles.caption}>이날 대화한 밤토리</span>
            <strong className={styles.bamtoriName}>{bamtori.name}</strong>
            <span className={styles.bamtoriStyle}>{bamtori.style}</span>
          </div>
        </div>
      )}

      {/* 2) 감정 변화(넓게) + 수면 만족도(좁게) */}
      <div className={hasConversation ? styles.pair : undefined}>
        {hasConversation && (
          <div className={styles.card}>
            <h3 className={styles.cardTitle}>감정 변화</h3>
            {isReportEmotion(start) || isReportEmotion(emotion) ? (
              <div className={styles.change}>
                <EmotionStep
                  caption="시작"
                  emotion={isReportEmotion(start) ? EMOTION_BY_ID[start].label : null}
                  arousal={conversation?.startArousal}
                />
                <span className={styles.arrow} aria-hidden="true">→</span>
                <EmotionStep
                  caption="마무리"
                  emotion={isReportEmotion(emotion) ? EMOTION_BY_ID[emotion].label : null}
                  arousal={conversation?.endArousal}
                  tone={conversation?.sentiment}
                />
              </div>
            ) : <p className={styles.empty}>감정 변화 기록이 없어요.</p>}
          </div>
        )}
        <div className={`${styles.card} ${styles.scoreCard}`}>
          <h3 className={styles.cardTitle}>수면 만족도</h3>
          {score === null ? (
            <p className={styles.empty} role={error ? 'alert' : undefined}>
              {error ? '수면 기록을 불러오지 못했어요.' : '기록 없음'}
            </p>
          ) : (
            <p className={styles.score}>
              {score}<span className={styles.scoreUnit}>점</span>
            </p>
          )}
        </div>
      </div>

      {/* 3) 대화 요약 */}
      {hasConversation && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>대화 요약</h3>
          <p className={styles.summary}>{conversation?.summary ?? '대화 요약 기록이 없어요.'}</p>
          {keywords?.length ? (
            <ul className={styles.keywords}>
              {keywords.map((keyword) => <li key={keyword}>#{keyword}</li>)}
            </ul>
          ) : null}
        </div>
      )}

      {/* 4) AI 감정 분석 */}
      {hasConversation && (
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>AI 감정 분석</h3>
          {hasScores ? (
            <>
              <EmotionRadarChart startScores={conversation?.startScores} endScores={conversation?.endScores} />
              <p className={styles.chartNote}>밤토리가 대화 내용을 바탕으로 분석한 감정이에요</p>
            </>
          ) : <p className={styles.empty}>감정 분석 기록이 없어요.</p>}
        </div>
      )}
    </section>
  )
}
