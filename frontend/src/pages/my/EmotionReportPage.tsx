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
import type { EmotionId } from '../../constants/emotions'
import { ROUTES } from '../../constants/routes'
import ChatFab from '../../features/chat/components/ChatFab'
import ChatLayer, { type ChatMode } from '../../features/chat/components/ChatLayer'
import { MonthSwitcher, ReportTitleBar, WeekdayLabels } from '../../features/report/components/ReportHeader'
import EmotionSleepChart, { type WeekPoint } from '../../features/report/components/EmotionSleepChart'
import DailyReportSheet from '../../features/report/components/DailyReportSheet'
import { octoberReportExample } from '../../features/report/octoberReportExample'
import { novemberReportExample } from '../../features/report/novemberReportExample'
import { resolveReportDay, type ReportDay, type ReportRecord } from '../../features/report/reportDay'
import { EMOTION_BY_ID, isReportEmotion, REPORT_EMOTIONS } from '../../features/report/reportEmotions'
import { useNickname } from '../../store/nickname'
import { readDailySleepHistory, toDateKey } from '../../store/sleepScore'
import styles from './My.module.css'

const POSITIVE: EmotionId[] = ['happy', 'surprise']

type YearMonth = { year: number; month: number } // month: 1~12

const exampleMonth = { year: 2026, month: 10 }
const monthIndex = ({ year, month }: YearMonth) => year * 12 + month - 1
const localMonth = (date: Date): YearMonth => ({ year: date.getFullYear(), month: date.getMonth() + 1 })
const addMonth = ({ year, month }: YearMonth, diff: number): YearMonth => {
  const d = new Date(year, month - 1 + diff, 1)
  return { year: d.getFullYear(), month: d.getMonth() + 1 }
}

/** 그 달의 날짜 수, 1일의 요일(0=일), 날짜별 기록 (없는 달은 모두 null) */
function monthInfo(ym: YearMonth, actualRecords: ReadonlyMap<string, ReportRecord>, today: Date) {
  const days = new Date(ym.year, ym.month, 0).getDate()
  const firstWeekday = new Date(ym.year, ym.month - 1, 1).getDay()
  return {
    firstWeekday,
    records: Array.from({ length: days }, (_, i) => {
      const date = new Date(ym.year, ym.month - 1, i + 1)
      if (date > today) return resolveReportDay(date)
      const actual = actualRecords.get(toDateKey(date))
      const example = import.meta.env.DEV && !actual
        ? (monthIndex(ym) === monthIndex(exampleMonth) ? octoberReportExample(i + 1) : novemberReportExample(date, today))
        : undefined
      return resolveReportDay(date, actual, example)
    }),
  }
}

/** 달력 줄(일~토) 단위로 주별 평균 수면 만족도·긍정 감정 비율·가장 많았던 감정 계산 */
function weeklyPoints(records: ReportDay[], firstWeekday: number): WeekPoint[] {
  const weeks: WeekPoint[] = []
  for (let start = 0, w = 1; start < records.length; w++) {
    const end = w === 1 ? 7 - firstWeekday : start + 7
    const week = records.slice(start, end)
    const emotions = week.map(({ emotion }) => emotion).filter(isReportEmotion)
    const scores = week.map(({ score }) => score).filter((s): s is number => s !== null)
    const count = (id: EmotionId) => emotions.filter((e) => e === id).length
    const top = emotions.length
      ? REPORT_EMOTIONS.reduce((a, b) => (count(b.id) > count(a.id) ? b : a)).id
      : null
    weeks.push({
      label: `${w}주`,
      sleep: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
      positive: emotions.length ? Math.round((emotions.filter((e) => POSITIVE.includes(e)).length / emotions.length) * 100) : null,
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
  const [today, setToday] = useState(() => new Date())
  const [browsedMonth, setBrowsedMonth] = useState<YearMonth | null>(null)
  const [selectedDay, setSelectedDay] = useState<ReportDay | null>(null)
  const dateTrigger = useRef<HTMLButtonElement>(null)
  const todayKey = toDateKey(today)
  const selectedKey = selectedDay ? toDateKey(selectedDay.date) : null
  const currentMonth = localMonth(today)
  const currentIndex = monthIndex(currentMonth)
  let firstMonth = import.meta.env.DEV && monthIndex(exampleMonth) <= currentIndex ? exampleMonth : currentMonth
  const actualRecords = new Map<string, ReportRecord>()
  for (const { date, score } of readDailySleepHistory()) {
    const [year, month, day] = date.split('-').map(Number)
    const localDate = new Date(year, month - 1, day)
    if (toDateKey(localDate) !== date || localDate > today) continue
    actualRecords.set(date, { score })
    const recordMonth = localMonth(localDate)
    if (monthIndex(recordMonth) < monthIndex(firstMonth)) firstMonth = recordMonth
  }
  const requestedMonth = browsedMonth ?? currentMonth
  const shown = monthIndex(requestedMonth) < monthIndex(firstMonth) ? firstMonth : requestedMonth
  const isThisMonth = monthIndex(shown) === currentIndex
  const isFirstMonth = monthIndex(shown) === monthIndex(firstMonth)

  function moveMonth(direction: -1 | 1) {
    const next = addMonth(shown, direction)
    const nextIndex = monthIndex(next)
    if (nextIndex < monthIndex(firstMonth)) return
    setBrowsedMonth(nextIndex === currentIndex ? null : next)
  }

  useEffect(() => {
    let timer: number
    const refresh = () => {
      window.clearTimeout(timer)
      const now = new Date()
      setToday((previous) => toDateKey(previous) === toDateKey(now) ? previous : now)
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
      timer = window.setTimeout(refresh, Math.min(midnight.getTime() - now.getTime(), 60_000))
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
    setSelectedDay(null)
    window.requestAnimationFrame(() => dateTrigger.current?.focus({ preventScroll: true }))
  }

  function goBack() {
    // BrowserRouter starts a directly opened document at index 0, even with external browser history.
    const index = window.history.state?.idx
    if (typeof index === 'number' && index > 0) navigate(-1)
    else navigate(ROUTES.HOME, { replace: true })
  }

  const { firstWeekday, records } = monthInfo(shown, actualRecords, today)
  const emotionCounts = REPORT_EMOTIONS.map((emotion) => ({
    ...emotion,
    count: records.filter((day) => day.emotion === emotion.id).length,
  }))
  const total = emotionCounts.reduce((sum, emotion) => sum + emotion.count, 0)
  const hasChartData = total > 0 || records.some(({ score }) => score !== null)
  const weeks = weeklyPoints(records, firstWeekday)

  return (
    <main className={`screen ${styles.page}`}>
      <div className={`${styles.scroll} ${showChatButton ? styles.scrollWithFab : ''}`} inert={selectedDay !== null}>
        <ReportTitleBar nickname={nickname} onBack={goBack} onSettings={() => navigate(ROUTES.SETTINGS)} />

        <div className={`${styles.card} ${styles.calendarCard}`}>
          <MonthSwitcher
            label={`${shown.year}년 ${shown.month}월`}
            onPrev={() => moveMonth(-1)}
            onNext={() => moveMonth(1)}
            prevDisabled={isFirstMonth}
          />
          <div className={styles.calendar}>
            <WeekdayLabels />
            {Array.from({ length: firstWeekday }, (_, i) => (
              <span key={`blank-${i}`} className={styles.dayRing} />
            ))}
            {records.map((record) => {
              const { date, emotion, score } = record
              const day = date.getDate()
              const dateKey = toDateKey(date)
              const isToday = dateKey === todayKey
              const isFuture = date > today
              const isSelected = dateKey === selectedKey
              const e = isReportEmotion(emotion) ? EMOTION_BY_ID[emotion] : null
              // 반시계 방향으로 채워지는 테두리의 끝에 진행 방향 화살표를 배치합니다.
              const endAngle = score !== null ? -90 - score * 3.6 : -90
              const endRadians = endAngle * Math.PI / 180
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
                    setSelectedDay(record)
                  }}
                  className={`${styles.dayRing} ${styles.dayButton} ${isToday ? styles.todayDay : ''} ${isSelected ? styles.selectedDay : ''}`}
                >
                  <span
                    className={`${styles.dayCell} ${e ? styles.dayFilled : ''}`}
                    style={e ? { background: e.color, color: e.textColor } : undefined}
                  >
                    {day}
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
                      {score > 0 && (
                        <path
                          d="M 0 0 L -3.5 -2 L -3.5 2 Z"
                          transform={`translate(${14 + 13.5 * Math.cos(endRadians)} ${14 + 13.5 * Math.sin(endRadians)}) rotate(${endAngle - 90})`}
                          className={styles.ringArrow}
                        />
                      )}
                    </svg>
                  )}
                  {isToday && <span className={styles.todayLabel} aria-hidden="true">오늘</span>}
                </button>
              )
            })}
          </div>
          <span className={styles.caption}>날짜 색 = 감정 · 테두리 = 수면 만족도 (한 바퀴 100점)</span>
        </div>

        <div className={`${styles.card} ${styles.ratioCard}`}>
          <span className={styles.cardTitle}>{isThisMonth ? '이번 달' : `${shown.month}월`} 감정 비율</span>
          <div className={`${styles.ratioBar} ${total === 0 ? styles.ratioEmpty : ''}`} aria-hidden="true">
            {total > 0 &&
              emotionCounts.map((e) => (
                <div key={e.id} style={{ background: e.color, width: `${(e.count / total) * 100}%` }} />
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
