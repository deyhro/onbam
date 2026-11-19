/**
 * [features/report/components/ReportHeader.tsx] 마이페이지 리포트 공통 UI
 * - ReportTitleBar: 상단 'OO님의 리포트' 제목 (설정한 닉네임) + 설정 버튼
 * - MonthSwitcher: '2026년 10월' 과 이전/다음 화살표 (월간은 한 달씩, 주간은 한 주씩 이동)
 * - WeekdayLabels: 달력 요일 줄 (일~토)
 */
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
  /** 화살표 버튼을 읽어 줄 이름 (월간: '이전 달'/'다음 달', 주간: '이전 주'/'다음 주') */
  prevLabel?: string
  nextLabel?: string
  /** 다음 버튼을 막을 때 true (예: 이번 주보다 뒤로는 갈 수 없음) */
  nextDisabled?: boolean
}

/** '2026년 11월' 글자와 양옆 이전/다음 화살표 (월간·주간 캘린더 공통) */
export function MonthSwitcher({ value, onPrev, onNext, prevLabel = '이전 달', nextLabel = '다음 달', nextDisabled = false }: MonthProps) {
  return (
    <div className={styles.month}>
      <button type="button" aria-label={prevLabel} className={styles.arrow} onClick={onPrev}>
        <ChevronLeftIcon size={18} />
      </button>
      <span className={styles.monthLabel} aria-live="polite">
        {value.year}년 {value.month}월
      </span>
      <button type="button" aria-label={nextLabel} className={styles.arrow} onClick={onNext} disabled={nextDisabled}>
        <ChevronRightIcon size={18} />
      </button>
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
