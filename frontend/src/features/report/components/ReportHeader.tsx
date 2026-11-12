/**
 * [features/report/components/ReportHeader.tsx] 마이페이지 리포트 공통 UI
 * - ReportTitleBar: 상단 'OO님의 리포트' 제목 (설정한 닉네임) + 설정 버튼
 * - MonthSwitcher: '2026년 10월' 과 이전/다음 달 버튼
 * - WeekdayLabels: 달력 요일 줄 (일~토)
 */
import { ChevronLeftIcon, ChevronRightIcon, SettingsIcon } from '../../../components/common/icons'
import styles from './ReportHeader.module.css'

type TitleProps = {
  nickname: string
  onSettings?: () => void
}

/** 상단 'OO님의 리포트' 제목 + 설정 버튼 (예전 감정/수면 만족도 탭을 합친 화면) */
export function ReportTitleBar({ nickname, onSettings }: TitleProps) {
  return (
    <div className={styles.top}>
      <h1 className={styles.title}>{nickname}님의 리포트</h1>
      <button type="button" aria-label="설정" className={styles.settings} onClick={onSettings}>
        <SettingsIcon />
      </button>
    </div>
  )
}

type MonthProps = {
  label: string
  onPrev?: () => void
  onNext?: () => void
}

export function MonthSwitcher({ label, onPrev, onNext }: MonthProps) {
  return (
    <div className={styles.month}>
      <button type="button" aria-label="이전 달" className={styles.arrow} onClick={onPrev}>
        <ChevronLeftIcon size={16} />
      </button>
      <span className={styles.monthLabel}>{label}</span>
      <button type="button" aria-label="다음 달" className={styles.arrow} onClick={onNext}>
        <ChevronRightIcon size={16} />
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
