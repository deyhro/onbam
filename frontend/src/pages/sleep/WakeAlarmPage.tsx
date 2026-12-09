/**
 * [pages/sleep] 13. 기상 알람 화면
 * - 디자인 시트 v3 "기상 알람" + v4 (그레인, 손잡이가 살짝 밀렸다 돌아오는 인터랙션)
 * - 지금 시각은 24시간 표기로 크게 하나 (수면모드와 같은 크기). 진동은 알람이 울릴 때만 (안드로이드 AlarmService)
 * - 아침 알람이라 라이트/다크 모드와 상관없이 항상 어두운 색 (--night-... 변수)
 * - 정한 기상 시간이 되면 휴대폰이 잠겨 있어도 화면이 켜지며 이 화면이 뜨고 알람음이 울림
 *   (안드로이드 WakeAlarmPlugin → native/wakeAlarm.ts, features/sleep/WakeAlarmSync 가 이 화면으로 이동)
 * - '밀어서 알람 끄기' 손잡이를 끝까지(85% 이상) 밀면 알람음이 멈추고 수면 만족도 조사(40% 시트)로 이동
 * - '5분 후 다시 알림'(밑줄 글자) → 지금 울리는 알람음은 바로 꺼지고 5분 뒤 다시 울림 (native/wakeAlarm snooze)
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

const KNOB = 48
const PAD = 6

export default function WakeAlarmPage() {
  const navigate = useNavigate()
  const bamtori = BAMTORI_BY_ID[useBamtori()]
  const plan = useSleepPlan()
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 10_000)
    return () => window.clearInterval(t)
  }, [])
  // 24시간 표기 ('07:00')
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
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
      {/* v4 그레인: 밤 바탕 위에 한 겹 */}
      <div className="grain" aria-hidden="true" />
      <div className={styles.badge}>
        <span className={styles.badgeDot} aria-hidden="true" />
        기상 알람
      </div>

      {/* 화면의 주인공: 지금 시각 */}
      <section className={styles.alarmTime} aria-label="현재 시각">
        <span className={styles.alarmDate}>
          {now.getMonth() + 1}월 {now.getDate()}일 {WEEKDAYS[now.getDay()]}요일
        </span>
        <time className={styles.clock} dateTime={now.toISOString()} aria-label={`현재 시각 ${now.getHours()}시 ${minutes}분`}>
          {hours}<span className={styles.colon}>:</span>{minutes}
        </time>
        <span className={styles.clockSub}>{sleptText(plan.bed, plan.wake)} 잤어요.</span>
      </section>

      {/* 밤토리 한마디: 말풍선 상자 없이 얼굴 + 이름 + 문장 */}
      <section className={styles.toryMessage} aria-label="밤토리 한마디">
        <img src={bamtori.image} alt="" />
        <div className={styles.toryText}>
          <span className={styles.toryName}>{bamtori.name}</span>
          <p>잘 주무셨어요?<br />서두르지 말고 천천히 몸을 깨워볼까요?</p>
        </div>
      </section>

      {/* 알람 조작: 다시 알림(밑줄 글자) + 밀어서 끄기 */}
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
            className={`${styles.sliderKnob} ${!dragging && dx === 0 ? styles.nudge : ''}`}
            style={dx || dragging ? { transform: `translateX(${dx}px)`, transition } : undefined}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
                e.preventDefault()
                dismiss()
              }
            }}
          >
            <ArrowRightIcon size={22} />
          </button>
        </div>
      </div>
    </main>
  )
}
