/**
 * [features/onboarding/components/SleepTimeSheet.tsx] 수면 시간 팝업 (디자인 시트 v3 · 수면 시간 변경 / 수면 시간 설정)
 * - 메인 홈의 '시간 변경' → '수면 시간 변경' (취침 · 기상 휠만)
 * - 설정의 '수면 시간 설정' (weekdays 를 넘기면) → 위에 적용 요일 + 취침 · 기상 휠
 *   · 요일은 글자만, 누르면 남색 동그라미 테두리 (다시 누르면 해제, 최소 1개)
 *   · 고른 요일들의 시간을 한 번에 바꿈 (마지막으로 누른 요일의 시간을 휠에 보여줌)
 * - 휠: 오전/오후 · 시 · 분 (1분 단위, 시 · 분은 눌러서 직접 입력) — TimeWheel
 * - 아래: 예상 수면 시간 한 줄 + 주 버튼 '저장' 하나. 닫기는 오른쪽 위 X (또는 뒤 배경 · 손잡이 끌어내리기)
 * - 저장하면 onSave('23:30', '07:00', 요일별 기상, 요일별 취침, 고른 요일) 형식으로 돌려줌
 */
import { useState } from 'react'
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

  return (
    <BottomSheet label={title} title={title} onClose={onClose}>
      <div className={`${styles.sheetBody} ${days ? styles.compactWheels : ''}`}>
        {/* 1. 적용 요일: 글자만, 고르면 동그라미 테두리 */}
        {days && (
          <div className={styles.weekdays} role="group" aria-label="적용 요일">
            {DAY_NAMES.map((day, index) => (
              <button key={day} type="button" aria-pressed={selected.includes(index)}
                className={`${styles.day} ${selected.includes(index) ? styles.dayOn : ''}`}
                onClick={() => {
                  const next = selected.includes(index) ? selected.filter(item => item !== index) : [...selected, index]
                  if (next.length === 0) return
                  setSelected(next)
                  setReference(next.includes(index) ? index : next[0])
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
