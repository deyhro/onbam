/**
 * [pages/my] 9. 마이페이지 – OO님의 리포트 화면
 * - 예전 '감정' / '수면 만족도' 두 탭을 한 화면으로 합침 (/emotion_report, /sleepsatisfaction 모두 이 화면)
 * - 월간 캘린더: 날짜 바로 아래 작은 점 = 그날 마지막 채팅 전후로 감정이 어떻게 달라졌는지
 *   악화(다홍) · 유지(회색) · 완화(연두) — 계산은 features/report/emotionRecovery
 *   오늘 날짜는 테두리 선으로 표시
 * - 날짜를 누르면 캘린더가 그 주 한 줄(주간)로 접히고, 아래 빈 공간에 그날의 기록(DailyReportPanel)이 나옴
 *   같은 주의 다른 날짜를 누르면 기록이 바로 바뀜. ‹ › 는 한 주씩 이동, '한 달 펼치기'로 다시 월간 캘린더
 * - 디자인 시트 v3 '마이 리포트' (카드 없이 화면에 바로, 구분은 얇은 선과 여백)
 * - 날짜를 골랐을 때: 위쪽 접힌 주간 캘린더는 고정, 아래 그날 기록만 스크롤
 * - 기록이 없는 날을 고르면 '이날은 남은 기록이 없어요' 안내 (DailyReportPanel)
 * - 제목 옆 물음표 → '리포트 보는 방법' 글래스 창 (v4). 다시 누르거나 X · 뒤로가기로 닫힘
 * - 톱니바퀴 → 설정. 떠 있는 채팅 버튼(끌어서 이동 가능) → 음성 대화 시트 → 키보드 버튼 → 텍스트 대화
 * - 실제 기록(서버 리포트 + 계정별 기기 내 수면 기록)을 표시. 2026년 10월에만 시연용 예시 기록이 있음
 *   (features/report/octoberReportExample, 같은 날짜에 실제 기록이 있으면 실제 기록 우선)
 * - 채팅 기록이 없어 달력 점이 없는 날은 누를 수 없음 (주 이동도 점 있는 날로만)
 * - 서버 리포트(features/report/api.ts)를 받으면 그 값을 '실제 기록'으로 우선 표시
 *   보고 있는 달이 바뀌면 월별 리포트, 날짜를 누르면 날짜별 리포트를 요청. 실패하면 기존 방식 그대로
 */
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { transitionPage } from '../../app/pageTransition'
import { ROUTES } from '../../constants/routes'
import ChatFab from '../../features/chat/components/ChatFab'
import ChatLayer, { type ChatMode } from '../../features/chat/components/ChatLayer'
import { MonthSwitcher, ReportHelp, ReportTitleBar, WeekdayLabels } from '../../features/report/components/ReportHeader'
import DailyReportPanel from '../../features/report/components/DailyReportPanel'
import { fetchDailyReport, fetchMonthlyReport } from '../../features/report/api'
import { octoberReportExamples } from '../../features/report/octoberReportExample'
import { CHANGE_LABEL } from '../../features/report/emotionRecovery'
import type { EmotionChange, ReportDay, ReportRecord } from '../../features/report/reportDay'
import { addReportMonth, millisecondsUntilLocalMidnight, monthInfo, reportDay, type YearMonth } from '../../features/report/reportMonth'
import { pushBackHandler } from '../../native'
import { useNickname } from '../../store/nickname'
import { useRoutine } from '../../store/routine'
import { getCompletedRoutineDates, useRoutineSelection, useRoutineSelectionKey } from '../../store/routineSelection'
import { readDailySleepHistory, toDateKey, useSleepScore } from '../../store/sleepScore'
import styles from './My.module.css'

/** 2026년 10월 예시 기록 (서버 리포트가 생기기 전 시연용, features/report/octoberReportExample) */
const OCTOBER_EXAMPLES = octoberReportExamples()

const monthIndex = ({ year, month }: YearMonth) => year * 12 + month - 1
const localMonth = (date: Date): YearMonth => ({ year: date.getFullYear(), month: date.getMonth() + 1 })
/** date 에서 days 일만큼 앞/뒤 날짜 (시각은 0시 0분) */
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)

type Props = {
  /** 다른 화면의 뒤 배경으로 쓸 때는 false (채팅 버튼 숨김) */
  showChatButton?: boolean
  /** 저장 완료된 계정의 대화 기록. 키는 기기 로컬 저장 날짜(YYYY-MM-DD). */
  completedConversations?: ReadonlyMap<string, Omit<ReportRecord, 'score'>>
}

export default function EmotionReportPage({ showChatButton = true, completedConversations }: Props) {
  const location = useLocation()
  const navigationType = useNavigationType()
  const fromHome = navigationType === 'PUSH' && location.state?.slideIn === true
  const coverHome = fromHome && location.state?.coverHome === true
  const navigate = useNavigate()
  const [chat, setChat] = useState<ChatMode>(null)
  const [helpOpen, setHelpOpen] = useState(false) // '리포트 보는 방법' 창
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const closeHelp = useCallback(() => setHelpOpen(false), [])
  const nickname = useNickname()
  const [today, setToday] = useState(() => new Date())
  const [browsedMonth, setBrowsedMonth] = useState<YearMonth | null>(null)
  // 고른 날짜가 있으면 주간 캘린더 + 아래 기록, 없으면 월간 캘린더
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const todayKey = toDateKey(today)
  const selectedKey = selectedDate ? toDateKey(selectedDate) : null
  const currentMonth = localMonth(today)
  const currentIndex = monthIndex(currentMonth)
  // 서버에서 받은 리포트 (월별: 달력용 / 날짜별: 일일 기록 패널용). 키는 'YYYY-MM-DD'
  const [monthlyRecords, setMonthlyRecords] = useState<ReadonlyMap<string, ReportRecord>>(() => new Map())
  const [dailyRecords, setDailyRecords] = useState<ReadonlyMap<string, ReportRecord>>(() => new Map())
  useSleepScore()
  useRoutine('bed')
  useRoutine('wake')
  useRoutineSelection(useRoutineSelectionKey('bed'), 'bed')
  useRoutineSelection(useRoutineSelectionKey('wake'), 'wake')
  // 10월 예시 기록(시연용) 위에 실제 기록을 덮어씀 → 같은 날짜면 실제 기록이 우선
  const actualRecords = new Map<string, ReportRecord>([...OCTOBER_EXAMPLES, ...(completedConversations ?? [])])
  for (const { date, score } of readDailySleepHistory()) {
    actualRecords.set(date, { ...actualRecords.get(date), score })
  }
  // 서버 값이 있으면 기기 값보다 우선 (월별 → 날짜별 순서로 덮어씀). 서버 만족도가 비어 있으면 기기 값 유지
  for (const records of [monthlyRecords, dailyRecords]) {
    for (const [date, record] of records) {
      const previous = actualRecords.get(date)
      actualRecords.set(date, { ...previous, ...record, score: record.score ?? previous?.score })
    }
  }
  const shown = browsedMonth ?? currentMonth

  function moveMonth(direction: -1 | 1) {
    setBrowsedMonth((previous) => {
      const next = addReportMonth(previous ?? currentMonth, direction)
      return monthIndex(next) === currentIndex ? null : next
    })
  }

  // 월간 캘린더 스와이프: 손가락을 왼쪽으로 밀면 다음 달, 오른쪽으로 밀면 이전 달
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const SWIPE_MIN_PX = 50
  function onMonthPointerDown(e: PointerEvent<HTMLElement>) {
    swipeStart.current = { x: e.clientX, y: e.clientY }
  }
  function onMonthPointerUp(e: PointerEvent<HTMLElement>) {
    const start = swipeStart.current
    swipeStart.current = null
    if (!start) return
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    // 가로로 충분히 밀었고, 세로 스크롤보다 가로 움직임이 클 때만 달을 넘김
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(dy)) return
    moveMonth(dx < 0 ? 1 : -1)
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

  // 설명 창이 열려 있으면 안드로이드 뒤로가기로 창만 닫음
  useEffect(() => {
    if (!helpOpen) return
    return pushBackHandler(() => setHelpOpen(false))
  }, [helpOpen])

  function goBack() {
    // BrowserRouter starts a directly opened document at index 0, even with external browser history.
    const index = window.history.state?.idx
    transitionPage('exit-to-left', () => {
      if (typeof index === 'number' && index > 0) navigate(-1)
      else navigate(ROUTES.HOME, { replace: true })
    })
  }

  // ===== 주간 캘린더 =====
  // 고른 날짜가 들어 있는 주(일~토) 7일
  const weekStart = selectedDate ? addDays(selectedDate, -selectedDate.getDay()) : null
  const weekDays = weekStart
    ? Array.from({ length: 7 }, (_, i) => reportDay(addDays(weekStart, i), actualRecords, today))
    : []
  // 다음 주가 통째로 오늘 이후면 더 넘어갈 수 없음
  const nextWeekLocked = weekStart !== null && addDays(weekStart, 7) > today

  // ===== 서버 리포트 불러오기 =====
  // 화면에 보이는 달 목록 (월간: 보고 있는 달 / 주간: 그 주가 걸친 달 1~2개). 'YYYY-M' 을 쉼표로 이음
  const visibleMonths = weekStart
    ? [...new Set([localMonth(weekStart), localMonth(addDays(weekStart, 6))].map(({ year, month }) => `${year}-${month}`))]
    : [`${shown.year}-${shown.month}`]
  const visibleMonthsKey = visibleMonths.join(',')

  // 보이는 달이 바뀌면 월별 리포트 요청: GET /reports/monthly?month=YYYY-MM
  useEffect(() => {
    let cancelled = false // 응답이 오기 전에 다른 달로 넘어가면 늦게 온 응답은 버림
    for (const key of visibleMonthsKey.split(',')) {
      const [year, month] = key.split('-').map(Number)
      fetchMonthlyReport({ year, month }).then((records) => {
        if (cancelled || !records) return
        setMonthlyRecords((previous) => new Map([...previous, ...records]))
      })
    }
    return () => {
      cancelled = true
    }
  }, [visibleMonthsKey])

  // 날짜를 누르면 날짜별 리포트 요청: GET /reports/daily?date=YYYY-MM-DD
  useEffect(() => {
    if (!selectedKey) return
    let cancelled = false
    fetchDailyReport(selectedKey).then((record) => {
      if (cancelled || !record) return
      setDailyRecords((previous) => new Map(previous).set(selectedKey, record))
    })
    return () => {
      cancelled = true
    }
  }, [selectedKey])

  /**
   * 한 주 앞/뒤로 이동. 고를 수 있는 날(달력 점이 있는 날)로만 이동
   * - 그 주에 같은 요일이 고를 수 있으면 그날, 아니면 그 주에서 가장 가까운 점 있는 날
   * - 그 주에 점 있는 날이 없으면 그다음 주로 계속 (최대 반년). 끝까지 없으면 그대로
   */
  function moveWeek(direction: -1 | 1) {
    if (!selectedDate) return
    const selectable = (date: Date) => date <= today && reportDay(date, actualRecords, today).change !== undefined
    for (let week = 1; week <= 26; week++) {
      const target = addDays(selectedDate, direction * 7 * week)
      const start = addDays(target, -target.getDay())
      if (start > today) return
      const candidates = Array.from({ length: 7 }, (_, i) => addDays(start, i))
        .filter(selectable)
        .sort((a, b) => Math.abs(a.getTime() - target.getTime()) - Math.abs(b.getTime() - target.getTime()))
      if (candidates.length) {
        setSelectedDate(candidates[0])
        return
      }
    }
  }

  /** '한 달 펼치기': 고른 날짜가 있는 달의 월간 캘린더로 돌아감 */
  function expandMonth() {
    if (!selectedDate) return
    const month = localMonth(selectedDate)
    setBrowsedMonth(monthIndex(month) === currentIndex ? null : month)
    setSelectedDate(null)
  }

  // ===== 월간 캘린더 =====
  const { firstWeekday, records } = monthInfo(shown, actualRecords, today)
  const selectedDay = selectedDate
    ? weekDays.find(({ date }) => toDateKey(date) === selectedKey) ?? null
    : null

  // 이번 달 악화 · 유지 · 완화 날 수 (달력 점 개수와 같음)
  const changeCount = (kind: EmotionChange) =>
    records.filter((record) => record.date <= today && record.change === kind).length

  const completedBedDates = getCompletedRoutineDates('bed')
  const completedWakeDates = getCompletedRoutineDates('wake')
  function isRoutineDayComplete(date: Date) {
    const key = `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
    return completedBedDates.has(key) && completedWakeDates.has(key)
  }

  // 월간 집계에는 완료 표시 시점에 저장한 기록만 사용한다.
  const completedRoutineDays = records.filter(({ date }) => {
    return date <= today && isRoutineDayComplete(date)
  }).length
  const elapsedDays = records.filter(({ date }) => date <= today).length
  const routineCompletionRate = elapsedDays > 0 ? Math.round(completedRoutineDays / elapsedDays * 100) : 0
  // 오늘이 아직 끝나지 않았으면 어제부터 세어 진행 중인 연속 기록을 유지한다.
  let streakDate = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  if (!isRoutineDayComplete(streakDate)) streakDate = addDays(streakDate, -1)
  let routineStreak = 0
  while (isRoutineDayComplete(streakDate)) {
    routineStreak += 1
    streakDate = addDays(streakDate, -1)
  }

  /** 날짜 칸 하나 (월간·주간 공통): 숫자 + 바로 아래 악화/유지/완화 점. 주간에서는 숫자 위에 요일을 작게 */
  function renderDay(record: ReportDay, withWeekday = false) {
    const { date } = record
    const day = date.getDate()
    const dateKey = toDateKey(date)
    const isToday = dateKey === todayKey
    const isFuture = date > today
    const isSelected = dateKey === selectedKey
    const change = isFuture ? undefined : record.change
    const label = `${date.getMonth() + 1}월 ${day}일${isToday ? ' 오늘' : ''} · ${change ? CHANGE_LABEL[change] : '채팅 기록 없음'}`
    return (
      <button
        key={dateKey}
        type="button"
        // 채팅 기록이 없어 점이 없는 날(오늘 이후 포함)은 고를 수 없음
        disabled={!change}
        aria-current={isToday ? 'date' : undefined}
        aria-pressed={isSelected}
        aria-label={label}
        title={label}
        onClick={() => setSelectedDate(date)}
        className={styles.dayButton}
      >
        {withWeekday && <small className={styles.dayName}>{'일월화수목금토'[date.getDay()]}</small>}
        <span className={`${styles.dayCell} ${isToday ? styles.todayDay : ''} ${isSelected ? styles.selectedDay : ''}`}>
          {day}
        </span>
        <span className={`${styles.changeDot} ${change ? styles[change] : ''}`} aria-hidden="true" />
      </button>
    )
  }

  const page = (
    <main className={`screen ${styles.page}`} data-page-exit data-home-cover={coverHome || undefined}>
      <ReportTitleBar
        nickname={nickname}
        onBack={goBack}
        onSettings={() => transitionPage('enter', (coverHome) =>
          navigate(ROUTES.SETTINGS, { state: { slideIn: true, coverHome } }),
        )}
        helpOpen={helpOpen}
        helpButtonRef={helpButtonRef}
        onHelp={() => setHelpOpen((open) => !open)}
      />
      {helpOpen && <ReportHelp onClose={closeHelp} helpButtonRef={helpButtonRef} />}

      {selectedDate ? (
        <>
          {/* 주간 캘린더: 위에 고정 (아래 기록만 스크롤) */}
          <section className={styles.calendarArea} aria-label={`${localMonth(selectedDate).month}월 주간 달력`}>
            <MonthSwitcher
              value={localMonth(selectedDate)}
              onPrev={() => moveWeek(-1)}
              onNext={() => moveWeek(1)}
              prevLabel="이전 주"
              nextLabel="다음 주"
              nextDisabled={nextWeekLocked}
            />
            <div className={styles.calendar}>
              {weekDays.map((day) => renderDay(day, true))}
            </div>
            {/* 누르면 한 달 달력으로 다시 펼침 */}
            <button type="button" className={styles.expand} onClick={expandMonth}>
              한 달 펼치기
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </button>
          </section>
          <div className={`${styles.scroll} ${showChatButton ? styles.scrollWithFab : ''}`}>
            {selectedDay && <DailyReportPanel day={selectedDay} isToday={selectedKey === todayKey} />}
          </div>
        </>
      ) : (
        <div className={`${styles.scroll} ${showChatButton ? styles.scrollWithFab : ''}`}>
          {/* 월간 캘린더: 카드 없이 화면에 바로 */}
          <section
            className={styles.calendarArea}
            aria-label={`${shown.year}년 ${shown.month}월`}
            // 세로 스크롤은 브라우저에 맡기고, 가로 스와이프만 여기서 받음
            style={{ touchAction: 'pan-y' }}
            onPointerDown={onMonthPointerDown}
            onPointerUp={onMonthPointerUp}
            onPointerCancel={() => { swipeStart.current = null }}
          >
            <MonthSwitcher value={shown} onPrev={() => moveMonth(-1)} onNext={() => moveMonth(1)} />
            <div className={`${styles.calendar} ${styles.monthCalendar}`}>
              <WeekdayLabels />
              {Array.from({ length: firstWeekday }, (_, i) => (
                <span key={`blank-${i}`} aria-hidden="true" />
              ))}
              {records.map((day) => renderDay(day))}
            </div>
            <div className={styles.routineCompletionBox} role="group" aria-label="루틴 완료 현황">
              <div className={styles.routineCompletionStat}>
                <span>월간 루틴 완료율</span>
                <strong>{completedRoutineDays}일ㆍ{routineCompletionRate}%</strong>
              </div>
              <div className={styles.routineCompletionStat}>
                <span>루틴 연속 완료</span>
                <strong>{routineStreak}일</strong>
              </div>
            </div>
            {/* 점 색 안내 + 이번 달 악화 · 유지 · 완화 날 수 */}
            <div className={styles.calendarLegend}>
              {(['worse', 'same', 'better'] as const).map((kind) => (
                <span key={kind} className={styles.calendarLegendItem}>
                  <span className={`${styles.emotionSwatch} ${styles[kind]}`} aria-hidden="true" />
                  {CHANGE_LABEL[kind]} {changeCount(kind)}일
                </span>
              ))}
              <span className={styles.legendNote}>채팅 전후 감정 변화 기준</span>
            </div>
          </section>
          <p className={styles.emptyNote}>날짜를 누르면 그날 나눈 대화와 수면 기록을 볼 수 있어요.</p>
        </div>
      )}

      {showChatButton && !chat && <ChatFab onOpen={() => setChat('voice')} />}
      <ChatLayer mode={chat} onChange={setChat} />
    </main>
  )
  return fromHome && !coverHome ? <div className="page-slide-viewport page-enter-from-left">{page}</div> : page
}
