/**
 * [pages/my] 9. 마이페이지 – OO님의 리포트 (감정 + 수면 만족도 통합) 화면
 * - 예전 '감정' / '수면 만족도' 두 탭을 한 화면으로 합침 (/emotion_report, /sleepsatisfaction 모두 이 화면)
 * - 달력: 날짜 색 = 그날의 감정, 칸을 감싸는 테두리 = 그날의 수면 만족도
 *   (100점이면 한 바퀴, 50점이면 절반만 두름. 12시 방향에서 반시계 방향으로)
 * - 이번 달 감정 비율, 감정과 수면 만족도 차트(막대 = 주별 평균 수면 만족도, 선 = 주별 긍정 감정 비율)
 * - 달력 양옆 화살표로 지난 달 / 다음 달 이동. 감정 비율·차트도 그 달 기준
 * - 달력은 기종 너비에 맞춰 날짜 칸이 커짐 (360px 에서 34px, 넓은 화면에서 최대 42px)
 * - 톱니바퀴 → 설정. 떠 있는 채팅 버튼(끌어서 이동 가능) → 음성 대화 시트 → 키보드 버튼 → 텍스트 대화
 * - 2026년 10월 예시, 11월 개발용 예시 및 계정별 기기 내 수면 기록을 표시
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import ChatFab from '../../features/chat/components/ChatFab'
import ChatLayer, { type ChatMode } from '../../features/chat/components/ChatLayer'
import { MonthSwitcher, ReportTitleBar, WeekdayLabels } from '../../features/report/components/ReportHeader'
import EmotionSleepChart from '../../features/report/components/EmotionSleepChart'
import DailyReportSheet from '../../features/report/components/DailyReportSheet'
import SleepScoreRing from '../../features/report/components/SleepScoreRing'
import type { ReportRecord } from '../../features/report/reportDay'
import { addReportMonth, millisecondsUntilLocalMidnight, monthInfo, reportDay, type YearMonth } from '../../features/report/reportMonth'
import { EMOTION_BY_ID, isReportEmotion } from '../../features/report/reportEmotions'
import { countReportEmotions, weeklyPoints } from '../../features/report/reportStats'
import { useNickname } from '../../store/nickname'
import { readDailySleepHistory, toDateKey, useSleepScore } from '../../store/sleepScore'
import styles from './My.module.css'

const monthIndex = ({ year, month }: YearMonth) => year * 12 + month - 1
const localMonth = (date: Date): YearMonth => ({ year: date.getFullYear(), month: date.getMonth() + 1 })

type Props = {
  /** 다른 화면의 뒤 배경으로 쓸 때는 false (채팅 버튼 숨김) */
  showChatButton?: boolean
  /** 저장 완료된 계정의 대화 기록. 키는 기기 로컬 저장 날짜(YYYY-MM-DD). */
  completedConversations?: ReadonlyMap<string, Omit<ReportRecord, 'score'>>
}

export default function EmotionReportPage({ showChatButton = true, completedConversations }: Props) {
  const navigate = useNavigate()
  const [chat, setChat] = useState<ChatMode>(null)
  const nickname = useNickname()
  const [today, setToday] = useState(() => new Date())
  const [browsedMonth, setBrowsedMonth] = useState<YearMonth | null>(null)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const dateTrigger = useRef<HTMLButtonElement>(null)
  const todayKey = toDateKey(today)
  const selectedKey = selectedDate ? toDateKey(selectedDate) : null
  const currentMonth = localMonth(today)
  const currentIndex = monthIndex(currentMonth)
  useSleepScore()
  const actualRecords = new Map<string, ReportRecord>(completedConversations)
  for (const { date, score } of readDailySleepHistory()) {
    actualRecords.set(date, { ...actualRecords.get(date), score })
  }
  const shown = browsedMonth ?? currentMonth
  const isThisMonth = monthIndex(shown) === currentIndex

  function moveMonth(direction: -1 | 1) {
    setBrowsedMonth((previous) => {
      const next = addReportMonth(previous ?? currentMonth, direction)
      return monthIndex(next) === currentIndex ? null : next
    })
  }

  useEffect(() => {
    let timer: number
    const refresh = () => {
      window.clearTimeout(timer)
      const now = new Date()
      setToday((previous) => toDateKey(previous) === toDateKey(now) ? previous : now)
      timer = window.setTimeout(refresh, millisecondsUntilLocalMidnight(now))
    }
    refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  function closeDetails() {
    setSelectedDate(null)
    window.requestAnimationFrame(() => dateTrigger.current?.focus({ preventScroll: true }))
  }

  function goBack() {
    // BrowserRouter starts a directly opened document at index 0, even with external browser history.
    const index = window.history.state?.idx
    if (typeof index === 'number' && index > 0) navigate(-1)
    else navigate(ROUTES.HOME, { replace: true })
  }

  const { firstWeekday, records } = monthInfo(shown, actualRecords, today, import.meta.env.DEV)
  const selectedDay = selectedDate
    ? records.find(({ date }) => toDateKey(date) === selectedKey)
      ?? reportDay(selectedDate, actualRecords, today, import.meta.env.DEV)
    : null
  const emotionCounts = countReportEmotions(records)
  const total = emotionCounts.reduce((sum, emotion) => sum + emotion.count, 0)
  const hasChartData = total > 0 || records.some(({ score }) => score !== null)
  const weeks = weeklyPoints(records, firstWeekday)

  return (
    <main className={`screen ${styles.page}`}>
      <div className={`${styles.scroll} ${showChatButton ? styles.scrollWithFab : ''}`} inert={selectedDay !== null}>
        <ReportTitleBar nickname={nickname} onBack={goBack} onSettings={() => navigate(ROUTES.SETTINGS)} />

        <div className={`${styles.card} ${styles.calendarCard}`}>
          <MonthSwitcher
            value={shown}
            onPrev={() => moveMonth(-1)}
            onNext={() => moveMonth(1)}
            onSelect={(month) => setBrowsedMonth(monthIndex(month) === currentIndex ? null : month)}
          />
          <div className={styles.calendar}>
            <WeekdayLabels />
            {Array.from({ length: firstWeekday }, (_, i) => (
              <span key={`blank-${i}`} className={styles.dayRing} />
            ))}
            {records.map((record) => {
              const { date, emotion } = record
              const day = date.getDate()
              const dateKey = toDateKey(date)
              const isToday = dateKey === todayKey
              const score = isToday ? null : record.score
              const isFuture = date > today
              const isSelected = dateKey === selectedKey
              const e = isReportEmotion(emotion) ? EMOTION_BY_ID[emotion] : null
              const emotionLabel = e?.label ?? (emotion === 'neutral' ? '감정 기록 있음' : '감정 기록 없음')
              const label = `${day}일 ${emotionLabel}${score !== null ? ` · 수면 만족도 ${score}점` : ''}`
              return (
                <button
                  key={dateKey}
                  type="button"
                  aria-haspopup={isFuture ? undefined : 'dialog'}
                  disabled={isFuture}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={label}
                  title={label}
                  onClick={(event) => {
                    dateTrigger.current = event.currentTarget
                    setSelectedDate(date)
                  }}
                  className={`${styles.dayRing} ${styles.dayButton} ${isToday ? styles.todayDay : ''} ${isSelected ? styles.selectedDay : ''}`}
                >
                  <span
                    className={`${styles.dayCell} ${e ? styles.dayFilled : ''}`}
                    style={e ? { background: e.color, color: e.textColor } : undefined}
                  >
                    {day}
                  </span>
                  {score !== null && <SleepScoreRing score={score} className={styles.ringSvg} />}
                  {isToday && <span className={styles.todayLabel} aria-hidden="true">오늘</span>}
                </button>
              )
            })}
          </div>
          <div className={styles.calendarLegend}>
            <span className={styles.calendarLegendItem}>
              <span className={styles.emotionSwatch} style={{ background: EMOTION_BY_ID.happy.color }} aria-hidden="true" />
              날짜 색: 마지막 대화 후 감정
            </span>
            <span className={styles.calendarLegendItem}>
              <SleepScoreRing score={70} className={styles.ringSwatch} legend />
              테두리 채움: 수면 만족도 (100점 기준)
            </span>
          </div>
        </div>

        <div className={`${styles.card} ${styles.ratioCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardTitle}>{isThisMonth ? '이번 달' : `${shown.month}월`} 감정 비율</span>
            <span className={styles.recordCount}>총 {total}일 기록</span>
          </div>
          <div className={`${styles.ratioBar} ${total === 0 ? styles.ratioEmpty : ''}`} aria-hidden="true">
            {emotionCounts.filter(({ count }) => count > 0).map((emotion) => (
              <div key={emotion.id} style={{ background: emotion.color, flexGrow: emotion.count }} />
            ))}
          </div>
          <div className={styles.legend}>
            {emotionCounts.map((e) => (
              <div key={e.id} className={styles.legendItem}>
                <span
                  className={styles.legendDot}
                  style={{ background: e.color }}
                  aria-hidden="true"
                />
                {e.label} {e.count}일
              </div>
            ))}
          </div>
        </div>

        <div className={`${styles.card} ${styles.weekCard}`}>
          <span className={styles.cardTitle}>감정과 수면 만족도</span>
          {hasChartData ? (
            <EmotionSleepChart weeks={weeks} />
          ) : (
            <p className={styles.emptyNote}>이 달에는 아직 기록이 없어요.</p>
          )}
        </div>
      </div>

      {showChatButton && !chat && !selectedDay && <ChatFab onOpen={() => setChat('voice')} />}
      <ChatLayer mode={chat} onChange={setChat} />
      {selectedDay && (
        <DailyReportSheet
          key={selectedKey}
          day={selectedDay}
          isToday={selectedKey === todayKey}
          onClose={closeDetails}
        />
      )}
    </main>
  )
}
