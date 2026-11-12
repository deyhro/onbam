/**
 * [pages/my] 9. 마이페이지 – OO님의 리포트 (감정 + 수면 만족도 통합) 화면
 * - 예전 '감정' / '수면 만족도' 두 탭을 한 화면으로 합침 (/emotion_report, /sleepsatisfaction 모두 이 화면)
 * - 달력: 날짜 색 = 그날의 감정, 칸을 감싸는 테두리 = 그날의 수면 만족도
 *   (100점이면 한 바퀴, 50점이면 절반만 두름. 12시 방향에서 반시계 방향으로)
 * - 이번 달 감정 비율, 감정과 수면 만족도 차트(막대 = 주별 평균 수면 만족도, 선 = 주별 긍정 감정 비율)
 * - 톱니바퀴 → 설정. 떠 있는 채팅 버튼(끌어서 이동 가능) → 음성 대화 시트 → 키보드 버튼 → 텍스트 대화
 * - 지금은 예시 데이터 (TODO: 서버 데이터로 교체)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { EMOTIONS, EMOTION_BY_ID, type EmotionId } from '../../constants/emotions'
import { ROUTES } from '../../constants/routes'
import ChatFab from '../../features/chat/components/ChatFab'
import ChatLayer, { type ChatMode } from '../../features/chat/components/ChatLayer'
import { MonthSwitcher, ReportTitleBar, WeekdayLabels } from '../../features/report/components/ReportHeader'
import EmotionSleepChart, { type WeekPoint } from '../../features/report/components/EmotionSleepChart'
import { useNickname } from '../../store/nickname'
import styles from './My.module.css'

// 2026년 10월 예시 데이터 (null = 기록 없음)
const OCTOBER: (EmotionId | null)[] = [
  'neutral', 'happy', 'sad', 'neutral', 'happy', 'surprise', 'happy', null, 'sad', 'anger',
  'neutral', 'happy', 'fear', 'sad', 'neutral', null, 'happy', 'neutral', 'disgust', 'sad',
  'happy', 'surprise', 'happy', 'neutral', null, 'anger', 'neutral', 'sad', 'happy', 'happy', 'neutral',
]
// 같은 날의 수면 만족도 (0~100점, null = 기록 없음)
const SLEEP_SCORES: (number | null)[] = [
  72, 84, 55, 68, 80, 76, 88, null, 50, 42,
  66, 82, 38, 58, 70, null, 86, 74, 46, 60,
  90, 78, 84, 70, null, 44, 68, 56, 82, 92, 75,
]
const FIRST_WEEKDAY = 4 // 10월 1일 = 목요일
const POSITIVE: EmotionId[] = ['happy', 'surprise']

/** 달력 줄(일~토) 단위로 주별 평균 수면 만족도·긍정 감정 비율·가장 많았던 감정 계산 */
function weeklyPoints(): WeekPoint[] {
  const weeks: WeekPoint[] = []
  for (let start = 0, w = 1; start < OCTOBER.length; w++) {
    const end = w === 1 ? 7 - FIRST_WEEKDAY : Math.min(OCTOBER.length, start + 7)
    const emotions = OCTOBER.slice(start, end).filter((e): e is EmotionId => e !== null)
    const scores = SLEEP_SCORES.slice(start, end).filter((s): s is number => s !== null)
    const count = (id: EmotionId) => emotions.filter((e) => e === id).length
    const top = EMOTIONS.reduce((a, b) => (count(b.id) > count(a.id) ? b : a)).id
    weeks.push({
      label: `${w}주`,
      sleep: Math.round(scores.reduce((a, b) => a + b, 0) / Math.max(1, scores.length)),
      positive: Math.round((emotions.filter((e) => POSITIVE.includes(e)).length / Math.max(1, emotions.length)) * 100),
      top,
    })
    start = end
  }
  return weeks
}

type Props = {
  /** 다른 화면의 뒤 배경으로 쓸 때는 false (채팅 버튼 숨김) */
  showChatButton?: boolean
}

export default function EmotionReportPage({ showChatButton = true }: Props) {
  const navigate = useNavigate()
  const [chat, setChat] = useState<ChatMode>(null)
  const nickname = useNickname()
  const counts = Object.fromEntries(EMOTIONS.map((e) => [e.id, OCTOBER.filter((d) => d === e.id).length])) as Record<EmotionId, number>
  const total = OCTOBER.filter(Boolean).length
  const weeks = weeklyPoints()

  return (
    <main className={`screen ${styles.page}`}>
      <div className={`${styles.scroll} ${showChatButton ? styles.scrollWithFab : ''}`}>
        <ReportTitleBar nickname={nickname} onSettings={() => navigate(ROUTES.SETTINGS)} />

        <div className={`${styles.card} ${styles.calendarCard}`}>
          <MonthSwitcher label="2026년 10월" />
          <div className={styles.calendar}>
            <WeekdayLabels />
            {Array.from({ length: FIRST_WEEKDAY }, (_, i) => (
              <span key={`blank-${i}`} className={styles.dayRing} />
            ))}
            {OCTOBER.map((emotion, i) => {
              const e = emotion ? EMOTION_BY_ID[emotion] : null
              const score = SLEEP_SCORES[i]
              const label = `${i + 1}일 ${e ? e.label : '감정 기록 없음'}${score !== null ? ` · 수면 만족도 ${score}점` : ''}`
              return (
                <span
                  key={i}
                  role="img"
                  aria-label={label}
                  title={label}
                  className={styles.dayRing}
                >
                  <span
                    className={`${styles.dayCell} ${e ? styles.dayFilled : ''} ${emotion === 'neutral' ? styles.neutralRing : ''}`}
                    style={e ? { background: e.color, color: e.textColor } : undefined}
                  >
                    {i + 1}
                  </span>
                  {score !== null && (
                    // 수면 만족도 테두리: 날짜 원 가장자리 1px 위에 겹쳐 그려서 틈이 생기지 않음. 12시 방향에서 반시계 방향으로 점수만큼 채움
                    <svg className={styles.ringSvg} viewBox="0 0 28 28" aria-hidden="true">
                      <circle cx="14" cy="14" r="13.5" className={styles.ringTrack} />
                      <circle
                        cx="14"
                        cy="14"
                        r="13.5"
                        pathLength={100}
                        strokeDasharray={`${score} 100`}
                        transform="translate(28 0) scale(-1 1) rotate(-90 14 14)"
                        className={styles.ringFill}
                      />
                    </svg>
                  )}
                </span>
              )
            })}
          </div>
          <span className={styles.caption}>날짜 색 : 그날의 감정 · 테두리 : 수면 만족도 (한 바퀴 = 100점)</span>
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
          <span className={styles.cardTitle}>감정과 수면 만족도</span>
          <EmotionSleepChart weeks={weeks} />
        </div>
      </div>

      {showChatButton && !chat && <ChatFab onOpen={() => setChat('voice')} />}
      <ChatLayer mode={chat} onChange={setChat} />
    </main>
  )
}
