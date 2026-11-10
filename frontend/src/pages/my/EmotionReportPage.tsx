/**
 * [pages/my] 9. 마이페이지 – 감정 리포트 화면
 * - 디자인 시트 "app 7 · 마이페이지 – 감정 리포트" 기준
 * - 한 달 달력에 그날의 감정 색, 이번 달 감정 비율, 주별 수면 만족도 막대
 * - 지금은 디자인 시트의 예시 데이터 (TODO: 서버 데이터로 교체)
 */
import BottomNav from '../../components/layout/BottomNav'
import { EMOTIONS, EMOTION_BY_ID, type EmotionId } from '../../constants/emotions'
import { MonthSwitcher, ReportTabs, WeekdayLabels } from '../../features/report/components/ReportHeader'
import styles from './My.module.css'

// 2026년 10월 예시 데이터 (null = 기록 없음)
const OCTOBER: (EmotionId | null)[] = [
  'neutral', 'happy', 'sad', 'neutral', 'happy', 'surprise', 'happy', null, 'sad', 'anger',
  'neutral', 'happy', 'fear', 'sad', 'neutral', null, 'happy', 'neutral', 'disgust', 'sad',
  'happy', 'surprise', 'happy', 'neutral', null, 'anger', 'neutral', 'sad', 'happy', 'happy', 'neutral',
]
const FIRST_WEEKDAY = 4 // 10월 1일 = 목요일

const WEEKS: { label: string; score: number; top: EmotionId }[] = [
  { label: '1주', score: 76, top: 'happy' },
  { label: '2주', score: 64, top: 'anger' },
  { label: '3주', score: 70, top: 'sad' },
  { label: '4주', score: 78, top: 'happy' },
  { label: '5주', score: 66, top: 'sad' },
]

export default function EmotionReportPage() {
  const counts = Object.fromEntries(EMOTIONS.map((e) => [e.id, OCTOBER.filter((d) => d === e.id).length])) as Record<EmotionId, number>
  const total = OCTOBER.filter(Boolean).length

  return (
    <main className={`screen ${styles.page}`}>
      <div className={styles.scroll}>
        <ReportTabs active="emotion" />

        <div className={`${styles.card} ${styles.calendarCard}`}>
          <MonthSwitcher label="2026년 10월" />
          <div className={styles.calendar}>
            <WeekdayLabels />
            {Array.from({ length: FIRST_WEEKDAY }, (_, i) => (
              <span key={`blank-${i}`} className={styles.dayCell} />
            ))}
            {OCTOBER.map((emotion, i) => {
              const e = emotion ? EMOTION_BY_ID[emotion] : null
              return (
                <span
                  key={i}
                  className={`${styles.dayCell} ${e ? styles.dayFilled : ''} ${emotion === 'neutral' ? styles.neutralRing : ''}`}
                  style={e ? { background: e.color, color: e.textColor } : undefined}
                  title={e ? `${i + 1}일 ${e.label}` : `${i + 1}일 기록 없음`}
                >
                  {i + 1}
                </span>
              )
            })}
          </div>
        </div>

        <div className={`${styles.card} ${styles.ratioCard}`}>
          <span className={styles.cardTitle}>이번 달 감정 비율</span>
          <div className={styles.ratioBar} aria-hidden="true">
            {EMOTIONS.map((e) => (
              <div key={e.id} style={{ background: e.color, width: `${(counts[e.id] / total) * 100}%` }} />
            ))}
          </div>
          <div className={styles.legend}>
            {EMOTIONS.map((e) => (
              <div key={e.id} className={styles.legendItem}>
                <span
                  className={`${styles.legendDot} ${e.id === 'neutral' ? styles.neutralRing : ''}`}
                  style={{ background: e.color }}
                  aria-hidden="true"
                />
                {e.label} {counts[e.id]}일
              </div>
            ))}
          </div>
        </div>

        <div className={`${styles.card} ${styles.weekCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>감정과 수면 만족도</span>
            <button type="button" className={styles.more}>
              자세히
            </button>
          </div>
          <div
            role="img"
            aria-label={`10월 주별 평균 수면 만족도: ${WEEKS.map((w) => `${w.label} ${w.score}점 ${EMOTION_BY_ID[w.top].label}`).join(', ')}`}
            className={styles.weekChart}
          >
            {WEEKS.map((w) => (
              <div key={w.label} className={styles.weekCol} aria-hidden="true">
                <span className={styles.weekScore}>{w.score}</span>
                <div className={styles.weekBar} style={{ height: Math.round((w.score - 40) * 0.9) }} />
                <div className={styles.weekLabel}>
                  <span className={styles.weekDot} style={{ background: EMOTION_BY_ID[w.top].color }} />
                  {w.label}
                </div>
              </div>
            ))}
          </div>
          <span className={styles.caption}>막대: 주별 평균 수면 만족도 · 점: 가장 많았던 감정</span>
        </div>
      </div>

      <BottomNav active="my" />
    </main>
  )
}
