/**
 * [features/onboarding/components/SleepTimeSheet.tsx] 수면 시간 팝업 (디자인 시트 v3 · 수면 시간 변경 / 수면 시간 설정)
 * - 메인 홈의 '시간 변경' · 설정의 '수면 시간 설정' 모두 같은 창 (weekdays 를 넘기면) → 위에 적용 요일 + 취침 · 기상 휠
 *   (weekdays 를 안 넘기면 예전처럼 '수면 시간 변경' 휠만)
 *   · 요일은 글자만. 시간이 같은 요일끼리 반투명 띠로 묶어서 표시 (월~금 · 토~일처럼 묶음 여러 개)
 *     지금 고른(바꾸는 중인) 묶음은 진한 띠, 나머지는 옅은 띠
 *   · 한 번 누르면 그 요일 하나만 새로 골라짐 → 월~일을 하나씩 따로 설정할 수도 있음
 *   · 누른 채로 옆으로 끌면 지나간 요일들이 새로 골라짐 → 시간을 바꾸면 그 요일들만 바뀜
 *     (예: 월~화 끌기 → 시간 → 수 누르기 → 시간 → 목~금 끌기 → 시간 → 토~일 끌기 → 시간 = 네 묶음)
 *     이미 정한 묶음은 시간이 다르면 옅은 띠로 따로 남음 (붙어 있어도 시간이 같으면 한 묶음)
 * - 키보드가 올라오거나 화면이 낮으면 휠 위아래 값을 숨기고 간격을 줄여 창 전체가 보이게 (실시간)
 *   그래도 모자라면 창 안에서 위아래로 스크롤
 *   · 고른 요일들의 시간을 한 번에 바꿈 (마지막으로 누른 요일의 시간을 휠에 보여줌)
 * - 휠: 오전/오후 · 시 · 분 (1분 단위, 시 · 분은 눌러서 직접 입력) — TimeWheel
 * - 아래: 예상 수면 시간 한 줄 + 주 버튼 '저장' 하나. 닫기는 오른쪽 위 X (또는 뒤 배경 · 손잡이 끌어내리기)
 * - 저장하면 onSave('23:30', '07:00', 요일별 기상, 요일별 취침, 고른 요일) 형식으로 돌려줌
 */
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import { formatDuration, fromClock, toClock, type Time } from '../sleepTime'
import TimeWheel from './TimeWheel'
import styles from '../../settings/components/SettingsSheets.module.css'

type Props = {
  bed: string
  wake: string
  weekdays?: string[]
  bedDays?: string[]
  selectedDays?: number[]
  onSave: (bed: string, wake: string, wakeDays?: string[], bedDays?: string[], selectedDays?: number[]) => void
  onClose: () => void
}

const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일']

type DayTime = { bed: string; wake: string }
type DayGroup = { from: number; to: number; on: boolean }

/**
 * 요일 묶음: 붙어 있고 · 취침 · 기상 시간이 같고 · 고른 상태도 같은 요일끼리 띠 하나
 * - 예: 월~금 23:30/07:00, 토~일 01:00/09:00 → [월~금] [토~일] 두 묶음
 * - 지금 고른(바꾸는 중인) 묶음은 진한 띠, 나머지 묶음은 옅은 띠
 */
function dayGroups(days: DayTime[], selected: number[]) {
  const groups: DayGroup[] = []
  const keyOf = (i: number) => `${selected.includes(i)}|${days[i].bed}|${days[i].wake}`
  days.forEach((_, i) => {
    const last = groups[groups.length - 1]
    if (last && keyOf(last.to) === keyOf(i)) last.to = i
    else groups.push({ from: i, to: i, on: selected.includes(i) })
  })
  return groups
}

/**
 * 화면(보이는 영역) 높이를 실시간으로 보고 '작게 보기'가 필요한지 알려 줌
 * - 키보드가 올라와 보이는 높이가 지금까지 본 가장 큰 높이보다 150px 넘게 줄었을 때
 * - 또는 화면 자체가 600px 보다 낮을 때 (가로 모드, 작은 폰)
 * - visualViewport(키보드 반영) · window 크기가 바뀔 때마다 다시 계산
 */
function useCompactViewport() {
  const read = () => window.visualViewport?.height ?? window.innerHeight
  const tallest = useRef(Math.max(read(), window.innerHeight))
  const [compact, setCompact] = useState(() => read() < 600)
  useEffect(() => {
    const update = () => {
      const height = read()
      tallest.current = Math.max(tallest.current, window.innerHeight, height)
      setCompact(height < 600 || tallest.current - height > 150)
    }
    update()
    window.visualViewport?.addEventListener('resize', update)
    window.addEventListener('resize', update)
    return () => {
      window.visualViewport?.removeEventListener('resize', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return compact
}

export default function SleepTimeSheet({ bed, wake, weekdays, bedDays, selectedDays, onSave, onClose }: Props) {
  const [bedTime, setBedTime] = useState<Time>(fromClock(bed))
  const [wakeTime, setWakeTime] = useState<Time>(fromClock(wake))

  // 요일별 시간 (설정에서 열었을 때만)
  const [days, setDays] = useState(() => weekdays?.map((time, index) => ({ bed: bedDays?.[index] ?? bed, wake: time })))
  const [selected, setSelected] = useState<number[]>(selectedDays ?? [0, 1, 2, 3, 4, 5, 6])
  const [reference, setReference] = useState(selectedDays?.[0] ?? 0) // 휠에 보여줄 기준 요일
  const active = days?.[reference]
  const editingBed = active ? fromClock(active.bed) : bedTime
  const editingWake = active ? fromClock(active.wake) : wakeTime
  const title = days ? '수면 시간 설정' : '수면 시간 변경'

  // 휠을 돌리면: 고른 요일들의 시간을 한꺼번에 바꿈
  const changeTime = (field: 'bed' | 'wake', time: Time) => {
    if (field === 'bed') setBedTime(time)
    else setWakeTime(time)
    setDays(current => current?.map((day, index) => selected.includes(index) ? { ...day, [field]: toClock(time) } : day))
  }

  const save = () => {
    if (!days) {
      onSave(toClock(bedTime), toClock(wakeTime))
      return
    }
    const beds = days.map(day => day.bed)
    const wakes = days.map(day => day.wake)
    onSave(days[reference].bed, days[reference].wake, wakes, beds, selected)
  }

  // ----- 요일 끌어서 고르기 -----
  const weekdaysRef = useRef<HTMLDivElement>(null)
  const dayDrag = useRef<{ from: number; moved: boolean } | null>(null)
  const justDragged = useRef(false)

  /** 손가락 x 위치 → 요일 순번 (0=월 ~ 6=일). 요일 칸은 가로 7등분 */
  const dayAt = (clientX: number) => {
    const rect = weekdaysRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0) return 0
    return Math.min(6, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 7)))
  }
  const startDayDrag = (e: PointerEvent<HTMLDivElement>) => {
    dayDrag.current = { from: dayAt(e.clientX), moved: false }
    justDragged.current = false
  }
  const moveDayDrag = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dayDrag.current
    if (!drag) return
    const to = dayAt(e.clientX)
    if (to === drag.from && !drag.moved) return
    if (!drag.moved) {
      drag.moved = true
      e.currentTarget.setPointerCapture(e.pointerId) // 끌기 시작: 손가락이 요일 줄을 벗어나도 계속 따라감
    }
    // 시작 요일부터 지금 요일까지 한 번에 고름
    const [a, b] = drag.from <= to ? [drag.from, to] : [to, drag.from]
    setSelected(Array.from({ length: b - a + 1 }, (_, i) => a + i))
    setReference(drag.from)
  }
  const endDayDrag = () => {
    if (dayDrag.current?.moved) justDragged.current = true
    dayDrag.current = null
  }

  // 키보드(시 · 분 직접 입력)가 올라오거나 화면이 작으면 창 전체를 작게
  const compact = useCompactViewport()

  return (
    <BottomSheet label={title} title={title} onClose={onClose} className={styles.fitSheet}>
      <div className={`${styles.sheetBody} ${days ? styles.compactWheels : ''} ${compact ? styles.keyboardCompact : ''}`}>
        {/* 1. 적용 요일: 동그라미 테두리 없이, 시간이 같은 요일끼리 반투명 띠로 묶음 (묶음 여러 개)
              · 지금 고른 묶음 = 진한 띠 + 굵은 글자, 다른 묶음 = 옅은 띠
              · 한 번 누르면 그 요일 하나만 새로 고름 (요일마다 따로 설정)
              · 누른 채로 옆으로 끌면 지나간 요일들이 새로 골라짐 (예: 토 → 일 = 토~일) */}
        {days && (
          <div
            ref={weekdaysRef}
            className={styles.weekdays}
            role="group"
            aria-label="적용 요일"
            onPointerDown={startDayDrag}
            onPointerMove={moveDayDrag}
            onPointerUp={endDayDrag}
            onPointerCancel={() => (dayDrag.current = null)}
          >
            {dayGroups(days, selected).map(({ from, to, on }) => (
              <span
                key={from}
                className={`${styles.dayBand} ${on ? styles.dayBandOn : ''}`}
                aria-hidden="true"
                style={{ left: `calc(100% / 7 * ${from} + (100% / 7 - 36px) / 2)`, width: `calc(100% / 7 * ${to - from} + 36px)` }}
              />
            ))}
            {DAY_NAMES.map((day, index) => (
              <button key={day} type="button" aria-pressed={selected.includes(index)} data-day={index}
                className={`${styles.day} ${selected.includes(index) ? styles.dayOn : ''}`}
                onClick={() => {
                  // 끌어서 고른 직후의 click 은 무시 (끌기에서 이미 골랐음)
                  if (justDragged.current) {
                    justDragged.current = false
                    return
                  }
                  // 한 번 누르면 그 요일 하나만 새로 고름 → 그 요일만 따로 시간 설정 (월~일 모두 개별 설정 가능)
                  setSelected([index])
                  setReference(index)
                }}>
                <span>{day}</span>
              </button>
            ))}
          </div>
        )}

        {/* 2. 취침 · 기상 시간 */}
        <div className={styles.wheels}>
          <TimeWheel label="취침" dotColor="var(--color-accent)" value={editingBed} onChange={time => changeTime('bed', time)} />
          <TimeWheel label="기상" dotColor="#8f9ad0" value={editingWake} onChange={time => changeTime('wake', time)} />
        </div>

        {/* 3. 예상 수면 시간: 상자 없이 위 선 + 한 줄 */}
        <div className={styles.summary}>
          <span>예상 수면 시간</span>
          <strong>{formatDuration(editingBed, editingWake)}</strong>
        </div>

        <PrimaryButton onClick={save}>저장</PrimaryButton>
      </div>
    </BottomSheet>
  )
}
