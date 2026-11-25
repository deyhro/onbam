/**
 * [features/report/components/DailyReportPanel.tsx] 리포트 화면 아래 '그날 기록' (디자인 시트 v3 · 마이 리포트 날짜 선택)
 * - 캘린더에서 날짜를 누르면 캘린더 아래에 바로 표시 (카드 없이 선과 여백)
 * - 같은 주의 다른 날짜를 누르면 이 영역의 내용만 그날 것으로 바뀜
 * - 값은 서버 리포트(GET /reports/daily, features/report/api.ts)가 오면 그 값, 아니면 기기 저장값
 * - 순서: 날짜 제목 → 수면 만족도 · 대화 중 감정(각성도) → 채팅 요약(대화한 밤토리) → AI 감정 분석(방사형 차트)
 * - 기록이 하나도 없는 날: 밤토리 + '이날은 남은 기록이 없어요' 안내 (디자인 시트 v3 · 기록 없는 날)
 */
import { BAMTORI_BY_ID } from '../../../constants/bamtori'
import { useBamtori } from '../../../store/bamtori'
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
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** 대화 중 감정 하나: 감정 이름(앞 동그라미 = 긍정 노랑 / 부정 보라) + 아래 작게 각성도 */
function EmotionStep({ emotion, arousal, tone }: { emotion: string | null; arousal?: Arousal; tone?: Sentiment }) {
  return (
    <span className={styles.step}>
      <b className={styles.stepName}>
        {tone && <i className={`${styles.dot} ${styles[tone]}`} title={tone === 'positive' ? '긍정' : '부정'} />}
        {emotion ?? '기록 없음'}
      </b>
      {arousal && <small className={styles.arousal}>각성도 {AROUSAL_LABEL[arousal]}</small>}
    </span>
  )
}

export default function DailyReportPanel({ day, isToday }: Props) {
  const { date, emotion, score, source, isExampleScore, conversation } = day
  const myBamtori = BAMTORI_BY_ID[useBamtori()]
  const heading = `${date.getMonth() + 1}월 ${date.getDate()}일 ${WEEKDAYS[date.getDay()]}요일`
  const { error } = readDailySleepScore(toDateKey(date))
  const start = conversation?.start ?? null
  const bamtori = conversation?.bamtori ? BAMTORI_BY_ID[conversation.bamtori] : null
  const hasConversation = emotion !== null || conversation !== undefined
  const hasScores = conversation?.startScores !== undefined || conversation?.endScores !== undefined

  return (
    // aria-live: 다른 날짜를 누르면 바뀐 내용을 화면 낭독기가 알려 줌
    <section className={styles.panel} aria-label={`${heading} 기록`} aria-live="polite">
      <div className={styles.titleRow}>
        <h2 className={styles.title}>{heading}</h2>
        {(source === 'example' || isExampleScore) && <span className={styles.exampleLabel}>예시</span>}
      </div>

      {/* 기록이 하나도 없는 날: 상자 없이 가운데 안내 */}
      {!hasConversation && score === null ? (
        <div className={styles.empty} role="status">
          <img src={myBamtori.image} alt="" className={styles.emptyImage} />
          <p className={styles.emptyTitle}>{isToday ? '아직 오늘의 기록이 없어요' : '이날은 남은 기록이 없어요'}</p>
          <p className={styles.emptyText} role={error ? 'alert' : undefined}>
            {error ? '수면 기록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
              : isToday ? <>오늘 밤 밤토리와 이야기를 나누면<br />여기에 기록이 채워져요.</>
              : <>밤토리와 대화하거나 아침에 수면 만족도를 남기면<br />여기에서 다시 볼 수 있어요.</>}
          </p>
        </div>
      ) : (
        <>
          {/* 수면 만족도 · 대화 중 감정: 이름표 + 값 한 줄씩 */}
          <div>
            <div className={styles.kv}>
              <span>수면 만족도</span>
              {score === null
                ? <span className={styles.none} role={error ? 'alert' : undefined}>{error ? '불러오지 못했어요' : '기록 없음'}</span>
                : <b className={styles.score}>{score}점</b>}
            </div>
            <div className={`${styles.kv} ${styles.kvTall}`}>
              <span>대화 중 감정</span>
              {isReportEmotion(start) || isReportEmotion(emotion) ? (
                <span className={styles.change}>
                  <EmotionStep emotion={isReportEmotion(start) ? EMOTION_BY_ID[start].label : null} arousal={conversation?.startArousal} />
                  <span className={styles.arrow} aria-hidden="true">→</span>
                  <EmotionStep
                    emotion={isReportEmotion(emotion) ? EMOTION_BY_ID[emotion].label : null}
                    arousal={conversation?.endArousal}
                    tone={conversation?.sentiment}
                  />
                </span>
              ) : <span className={styles.none}>기록 없음</span>}
            </div>
          </div>

          {/* 채팅 요약: 이름표 옆에 대화한 밤토리 */}
          <div className={styles.block}>
            <span className={styles.label}>
              채팅 요약
              {bamtori && (
                <>
                  <img src={bamtori.image} alt="" className={styles.labelTory} />
                  <span className={styles.labelToryName}>{bamtori.name}와 대화</span>
                </>
              )}
            </span>
            <p className={styles.summary}>{conversation?.summary ?? '대화 요약 기록이 없어요.'}</p>
          </div>

          {/* AI 감정 분석 방사형 차트: 예전 그대로 (첫 감정 점선 → 마지막 감정 실선) */}
          <div className={styles.block}>
            <span className={styles.label}>AI 감정 분석</span>
            {hasScores
              ? <EmotionRadarChart startScores={conversation?.startScores} endScores={conversation?.endScores} />
              : <p className={styles.none}>감정 분석 기록이 없어요.</p>}
          </div>
        </>
      )}
    </section>
  )
}
