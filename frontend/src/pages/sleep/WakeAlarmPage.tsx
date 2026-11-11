/**
 * [pages/sleep] 13. 기상 알람 화면
 * - 디자인 시트 "app 11 · 기상 알람" 기준
 * - 아침 알람이라 라이트/다크 모드와 상관없이 항상 어두운 색 (--night-... 변수)
 * - '밀어서 알람 끄기' 손잡이를 끝까지(85% 이상) 밀면 알람이 꺼지고
 *   바로 수면 만족도 조사(40% 시트) 화면으로 이동
 * - TODO: 실제 알람 울림/스누즈는 native/ 에 연결
 */
import { useRef, useState, type PointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRightIcon } from '../../components/common/icons'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import styles from './Sleep.module.css'

const KNOB = 56
const PAD = 4

export default function WakeAlarmPage() {
  const navigate = useNavigate()
  const bamtori = BAMTORI_BY_ID.dan // TODO: 사용자가 고른 밤토리 (store)
  const trackRef = useRef<HTMLDivElement>(null)
  const startX = useRef(0)
  const [dx, setDx] = useState(0)
  const [dragging, setDragging] = useState(false)

  // 손잡이가 움직일 수 있는 최대 거리 (트랙 폭 - 손잡이 - 여백). 누를 때마다 다시 잼
  const [max, setMax] = useState(256)
  const maxDx = () => (trackRef.current ? trackRef.current.clientWidth - KNOB - PAD * 2 : max)
  const progress = dx / max
  const transition = dragging ? 'none' : 'transform 0.25s ease, width 0.25s ease'

  /** 알람 끄기 → 수면 만족도 조사 */
  const dismiss = () => navigate(ROUTES.SLEEP_RATING)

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
          <span className={styles.clockSub}>11월 6일 금요일</span>
          <div className={styles.alarmClock}>
            <span className={styles.alarmAmPm}>오전</span>
            <span className={styles.alarmHour}>7:00</span>
          </div>
          <span className={styles.slept}>7시간 18분 잤어요</span>
        </div>
        <div className={styles.toryMessage}>
          <span>{bamtori.name}</span>
          <p>잘 잤어? 서두르지 말고 천천히 몸을 깨워보자.</p>
        </div>
      </div>

      <div className={styles.alarmActions}>
        <button type="button" className={styles.snooze}>
          5분 후 다시 알림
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
