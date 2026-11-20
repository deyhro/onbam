/**
 * [pages/sleep] 13. 기상 알람 화면
 * - 디자인 시트 "app 11 · 기상 알람" 기준
 * - 아침 알람이라 라이트/다크 모드와 상관없이 항상 어두운 색 (--night-... 변수)
 * - 정한 기상 시간이 되면 휴대폰이 잠겨 있어도 화면이 켜지며 이 화면이 뜨고 알람음이 울림
 *   (안드로이드 WakeAlarmPlugin → native/wakeAlarm.ts, features/sleep/WakeAlarmSync 가 이 화면으로 이동)
 * - '밀어서 알람 끄기' 손잡이를 끝까지(85% 이상) 밀면 알람음이 멈추고 수면 만족도 조사(40% 시트)로 이동
 * - '5분 후 다시 알림' → 알람음을 멈추고 5분 뒤 다시 울림. 앱은 뒤로 가서 잠금 화면으로 돌아감
 * - 시각·날짜·잔 시간은 지금 시각과 저장된 취침/기상 시간(store/sleepPlan)으로 표시
 */
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRightIcon } from '../../components/common/icons'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import { snoozeWakeAlarm, stopWakeAlarm } from '../../native/wakeAlarm'
import { markWokeUp } from '../../features/sleep/api'
import { useBamtori } from '../../store/bamtori'
import { useSleepPlan } from '../../store/sleepPlan'
import styles from './Sleep.module.css'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const SNOOZE_MINUTES = 5

/** 취침~기상 사이 시간 ('7시간 30분') */
function sleptText(bed: string, wake: string) {
  const toMin = (c: string) => {
    const [h, m] = c.split(':').map(Number)
    return h * 60 + m
  }
  const d = (((toMin(wake) - toMin(bed)) % 1440) + 1440) % 1440
  return `${Math.floor(d / 60)}시간${d % 60 ? ` ${d % 60}분` : ''}`
}

const KNOB = 56
const PAD = 4

export default function WakeAlarmPage() {
  const navigate = useNavigate()
  const bamtori = BAMTORI_BY_ID[useBamtori()]
  const plan = useSleepPlan()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 10_000)
    return () => window.clearInterval(t)
  }, [])
  const hour12 = now.getHours() % 12 === 0 ? 12 : now.getHours() % 12
  const clock = `${hour12}:${String(now.getMinutes()).padStart(2, '0')}`
  const trackRef = useRef<HTMLDivElement>(null)
  const startX = useRef(0)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)

  // 손잡이가 움직일 수 있는 최대 거리 (트랙 폭 - 손잡이 - 여백). 누를 때마다 다시 잼
  const [max, setMax] = useState(256)
  const maxDx = () => (trackRef.current ? trackRef.current.clientWidth - KNOB - PAD * 2 : max)
  const progress = dx / max
  const transition = dragging ? 'none' : 'transform 0.25s ease, width 0.25s ease'

  /** 알람 끄기 → 수면 만족도 조사 (뒤로 가기로 알람 화면에 돌아오지 않도록 replace) */
  const dismiss = () => {
    void stopWakeAlarm()
    void markWokeUp() // 휴식모드 종료(MORNING) + 기상 시각 저장 (명세 API, 서버에 없으면 넘어감)
    navigate(ROUTES.SLEEP_RATING, { replace: true })
  }

  /** 5분 후 다시 알림 → 알람음 멈추고 앱은 뒤로 (다시 울리면 이 화면이 또 뜸) */
  const snooze = () => {
    void snoozeWakeAlarm(SNOOZE_MINUTES)
    navigate(ROUTES.HOME, { replace: true })
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    setMax(maxDx())
    startX.current = e.clientX - dx
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging) setDx(Math.max(0, Math.min(maxDx(), e.clientX - startX.current)))
  }
  const onUp = () => {
    if (!dragging) return
    setDragging(false)
    if (dx >= maxDx() * 0.85) {
      setDx(maxDx())
      dismiss()
    } else {
      setDx(0)
    }
  }

  return (
    <main className={`screen ${styles.night}`}>
      <div className={styles.badge}>
        <span className={styles.badgeDot} aria-hidden="true" />
        기상 알람
      </div>

      <div className={styles.alarmArea}>
        <div className={styles.alarmTime}>
          <span className={styles.clockSub}>
            {now.getMonth() + 1}월 {now.getDate()}일 {WEEKDAYS[now.getDay()]}요일
          </span>
          <div className={styles.alarmClock}>
            <span className={styles.alarmAmPm}>{now.getHours() < 12 ? '오전' : '오후'}</span>
            <span className={styles.alarmHour}>{clock}</span>
          </div>
          <span className={styles.slept}>{sleptText(plan.bed, plan.wake)} 잤어요</span>
        </div>
        <div className={styles.toryMessage}>
          <span>{bamtori.name}</span>
          <p>잘 잤어? 서두르지 말고 천천히 몸을 깨워보자.</p>
        </div>
      </div>

      <div className={styles.alarmActions}>
        <button type="button" className={styles.snooze} onClick={snooze}>
          {SNOOZE_MINUTES}분 후 다시 알림
        </button>
        <div
          ref={trackRef}
          className={styles.slider}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
        >
          <div className={styles.sliderFill} aria-hidden="true" style={{ width: KNOB + dx, transition }} />
          <span className={styles.sliderLabel} style={{ opacity: 1 - progress }}>
            밀어서 알람 끄기
          </span>
          <button
            type="button"
            aria-label="밀어서 알람 끄기"
            className={styles.sliderKnob}
            style={{ transform: `translateX(${dx}px)`, transition }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
                e.preventDefault()
                dismiss()
              }
            }}
          >
            <ArrowRightIcon />
          </button>
        </div>
      </div>
    </main>
  )
}
