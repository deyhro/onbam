/**
 * [features/report/components/ReportHeader.tsx] 마이페이지 리포트 공통 UI
 * - ReportTitleBar: 상단 'OO님의 리포트' 제목 (설정한 닉네임) + 설정 버튼
 * - MonthSwitcher: '2026년 10월' 과 이전/다음 달 버튼
 * - WeekdayLabels: 달력 요일 줄 (일~토)
 */
import { useEffect, useId, useRef, useState } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, SettingsIcon } from '../../../components/common/icons'
import type { YearMonth } from '../reportMonth'
import styles from './ReportHeader.module.css'

type TitleProps = {
  nickname: string
  onBack: () => void
  onSettings?: () => void
}

/** 상단 'OO님의 리포트' 제목 + 설정 버튼 (예전 감정/수면 만족도 탭을 합친 화면) */
export function ReportTitleBar({ nickname, onBack, onSettings }: TitleProps) {
  return (
    <div className={styles.top}>
      <button type="button" aria-label="뒤로가기" className={styles.back} onClick={onBack}>
        <ChevronLeftIcon size={22} />
      </button>
      <h1 className={styles.title}>{nickname}님의 리포트</h1>
      <button type="button" aria-label="설정" className={styles.settings} onClick={onSettings}>
        <SettingsIcon />
      </button>
    </div>
  )
}

type MonthProps = {
  value: YearMonth
  onPrev: () => void
  onNext: () => void
  onSelect: (month: YearMonth) => void
}

export function MonthSwitcher({ value, onPrev, onNext, onSelect }: MonthProps) {
  const [draft, setDraft] = useState<{ year: string; manual: boolean } | null>(null)
  const region = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const yearSelect = useRef<HTMLSelectElement>(null)
  const pickerId = useId()
  const isOpen = draft !== null
  const year = Number(draft?.year)

  useEffect(() => {
    if (!isOpen) return
    yearSelect.current?.focus({ preventScroll: true })
    function dismissOutside(event: PointerEvent) {
      const target = event.target
      if (target instanceof Node && !region.current?.contains(target) && !trigger.current?.contains(target)) {
        setDraft(null)
      }
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [isOpen])

  function closePicker() {
    setDraft(null)
    trigger.current?.focus({ preventScroll: true })
  }

  return (
    <div className={styles.month}>
      <button
        type="button"
        aria-label="이전 달"
        className={styles.arrow}
        onClick={() => {
          setDraft(null)
          onPrev()
        }}
      >
        <ChevronLeftIcon size={18} />
      </button>
      <span className={styles.monthLabel} aria-live="polite">
        <button
          ref={trigger}
          type="button"
          className={styles.monthTrigger}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={isOpen ? pickerId : undefined}
          onClick={() => setDraft(isOpen ? null : { year: String(value.year), manual: false })}
        >
          {value.year}년 {value.month}월
          <span className={styles.monthCaret} aria-hidden="true" />
        </button>
      </span>
      <button
        type="button"
        aria-label="다음 달"
        className={styles.arrow}
        onClick={() => {
          setDraft(null)
          onNext()
        }}
      >
        <ChevronRightIcon size={18} />
      </button>
      {draft && (
        <div
          ref={region}
          id={pickerId}
          role="dialog"
          aria-label="연도 및 월 선택"
          className={styles.monthPicker}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation()
              closePicker()
            }
          }}
        >
          <select
            ref={yearSelect}
            aria-label="연도"
            className={styles.yearField}
            value={draft.manual ? 'manual' : draft.year}
            onChange={(event) => {
              const selected = event.target.value
              setDraft(selected === 'manual' ? { ...draft, manual: true } : { year: selected, manual: false })
            }}
          >
            {Array.from({ length: 51 }, (_, index) => value.year + 25 - index).map((option) => (
              <option key={option} value={option}>{option}년</option>
            ))}
            <option value="manual">연도 직접 입력</option>
          </select>
          {draft.manual && (
            <input
              aria-label="이동할 연도"
              className={styles.yearField}
              type="number"
              step={1}
              value={draft.year}
              onChange={(event) => setDraft({ ...draft, year: event.target.value })}
            />
          )}
          <div className={styles.monthGrid}>
            {Array.from({ length: 12 }, (_, index) => {
              const month = index + 1
              const selected = year === value.year && month === value.month
              const date = new Date(0)
              date.setFullYear(year, month - 1, 1)
              return (
                <button
                  key={month}
                  type="button"
                  aria-pressed={selected}
                  disabled={!draft.year || !Number.isInteger(year) || Number.isNaN(date.getTime())}
                  onClick={() => {
                    onSelect({ year, month })
                    closePicker()
                  }}
                >
                  {month}월
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

export function WeekdayLabels() {
  return (
    <>
      {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
        <span key={d} className={styles.week}>
          {d}
        </span>
      ))}
    </>
  )
}
