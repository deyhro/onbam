/**
 * [features/onboarding/components/SleepTimeSheet.tsx] 취침/기상 시간 변경 팝업
 * - 메인 홈의 '시간 변경'을 누르면 아래에서 올라오는 팝업
 * - 설문 '취침/기상 시간' 화면의 시간 휠(TimeWheel)만 가져와서 사용
 * - 저장하면 onSave('23:30', '07:00') 형식으로 돌려줌. 뒤 배경이나 '취소'를 누르면 닫힘
 */
import { useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import sheet from '../../../components/common/SheetForm.module.css'
import { formatDuration, fromClock, toClock, type Time } from '../sleepTime'
import TimeWheel from './TimeWheel'
import styles from '../../settings/components/SettingsSheets.module.css'
import { DEFAULT_EXCEPTIONS, type AlarmException, type AlarmExceptions } from '../../../store/sleepPlan'

type Props = {
  bed: string
  wake: string
  weekdays?: string[]
  bedDays?: string[]
  selectedDays?: number[]
  exceptions?: AlarmExceptions
  onSave: (bed: string, wake: string, wakeDays?: string[], bedDays?: string[], selectedDays?: number[], exceptions?: AlarmExceptions) => void
  onClose: () => void
}

const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일']

export default function SleepTimeSheet({ bed, wake, weekdays, bedDays, selectedDays, exceptions, onSave, onClose }: Props) {
  const [bedTime, setBedTime] = useState<Time>(fromClock(bed))
  const [wakeTime, setWakeTime] = useState<Time>(fromClock(wake))

  const [days, setDays] = useState(() => weekdays?.map((time, index) => ({ bed: bedDays?.[index] ?? bed, wake: time })))
  const [selected, setSelected] = useState<number[]>(selectedDays ?? [0, 1, 2, 3, 4, 5, 6])
  const [reference, setReference] = useState(selectedDays?.[0] ?? 0)
  const [draftExceptions, setDraftExceptions] = useState(exceptions ?? DEFAULT_EXCEPTIONS)
  const [exceptionMenu, setExceptionMenu] = useState<'bed' | 'wake' | null>(null)
  const active = days?.[reference]
  const editingBed = active ? fromClock(active.bed) : bedTime
  const editingWake = active ? fromClock(active.wake) : wakeTime
  const mixed = days && selected.some(index => days[index].bed !== active?.bed || days[index].wake !== active?.wake)
  const title = days ? '수면 시간 설정' : '수면 시간 변경'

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
    onSave(days[reference].bed, days[reference].wake, wakes, beds, selected, draftExceptions)
  }

  return (
    <BottomSheet label={title} onClose={onClose}>
      <div className={`${sheet.body} ${days ? styles.timeBody : ''}`}>
        <div className={days ? styles.timeContent : styles.timePassthrough}>
          {!days && <h2 className={sheet.title}>{title}</h2>}
          {days && <>
            <div className={styles.dayHeading}>
              <span className={styles.dayLabel}>
                적용 요일{mixed ? ` · ${DAY_NAMES[reference]}요일 기준` : ''}
              </span>
              <p className={styles.dayGuide}>
                일어나는 날을 선택해 주세요.<br />
                예) 월요일 선택 → 일요일 밤 취침, 월요일 아침 기상
              </p>
            </div>
            <div className={styles.weekdays} aria-label="적용 요일">
            {DAY_NAMES.map((day, index) => (
              <button key={day} type="button" aria-pressed={selected.includes(index)}
                className={`${styles.sound} ${styles.dayButton} ${selected.includes(index) ? styles.soundOn : ''}`}
                onClick={() => {
                  const next = selected.includes(index) ? selected.filter(day => day !== index) : [...selected, index]
                  if (next.length === 0) return
                  setSelected(next)
                  setReference(next.includes(index) ? index : next[0])
                }}>{day}</button>
            ))}
            </div>
          </>}
          <div className={days ? styles.timeGroup : styles.timePassthrough}>
            <TimeWheel label="취침" dotColor="var(--color-accent)" value={editingBed} onChange={time => changeTime('bed', time)} className={days ? styles.timeWheel : sheet.inset} />
            <TimeWheel label="기상" dotColor="var(--color-line)" value={editingWake} onChange={time => changeTime('wake', time)} className={days ? styles.timeWheel : sheet.inset} />
          </div>
          <div className={`${sheet.summary} ${days ? styles.timeSummary : ''}`}>
            <span>예상 수면 시간</span>
            <strong>{formatDuration(editingBed, editingWake)}</strong>
          </div>
          {days && <section aria-label="알림·알람 예외 설정" className={styles.exceptions}>
            <div className={styles.exceptionHeading}>
              <span>알림·알람 예외 설정</span>
              <span>공휴일 · 1회 건너뛰기</span>
            </div>
            {(['bed', 'wake'] as const).map(kind => {
              const value = draftExceptions[kind]
              const label = kind === 'bed' ? '취침 준비 알림' : '기상 알람'
              const summary = value.skipHolidays && value.skipNextToken ? '예외 2개 적용'
                : value.skipNextToken ? '다음 1회 건너뛰기'
                : value.skipHolidays ? '공휴일에는 끄기' : '공휴일에도 알림'
              const update = (patch: Partial<AlarmException>) => setDraftExceptions(current => ({
                ...current, [kind]: { ...current[kind], ...patch },
              }))
              return <div key={kind} className={styles.exceptionItem}>
                <div className={styles.exceptionRow}>
                  <span>{label}</span>
                  <button type="button" className={styles.exceptionValue}
                    aria-label={`${label} 예외 설정, ${summary}`}
                    aria-expanded={exceptionMenu === kind} aria-controls={`exceptions-${kind}`}
                    onClick={() => setExceptionMenu(current => current === kind ? null : kind)}>{summary}</button>
                </div>
                {exceptionMenu === kind && <div id={`exceptions-${kind}`} className={styles.exceptionOptions}>
                  <label><input type="checkbox" checked={value.skipHolidays}
                    onChange={event => update({ skipHolidays: event.target.checked })} />공휴일에는 끄기</label>
                  <label><input type="checkbox" checked={Boolean(value.skipNextToken)}
                    onChange={event => update({ skipNextToken: event.target.checked ? crypto.randomUUID() : undefined })} />다음 1회 건너뛰기</label>
                </div>}
              </div>
            })}
          </section>}
        </div>
        <div className={`${sheet.actions} ${days ? styles.timeActions : ''}`}>
          <button type="button" className={sheet.cancel} onClick={onClose}>
            취소
          </button>
          <PrimaryButton onClick={save}>저장</PrimaryButton>
        </div>
      </div>
    </BottomSheet>
  )
}
