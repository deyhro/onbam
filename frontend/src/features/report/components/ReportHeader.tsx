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
  label: string
  onPrev?: () => void
  onNext?: () => void
  prevDisabled?: boolean
  /** 다음 달로 갈 수 없을 때 (이번 달을 보고 있을 때) */
  nextDisabled?: boolean
}

export function MonthSwitcher({ label, onPrev, onNext, prevDisabled = false, nextDisabled = false }: MonthProps) {
  return (
    <div className={styles.month}>
      <button type="button" aria-label="이전 달" className={styles.arrow} onClick={onPrev} disabled={prevDisabled}>
        <ChevronLeftIcon size={18} />
      </button>
      <span className={styles.monthLabel} aria-live="polite">
        {label}
      </span>
      <button type="button" aria-label="다음 달" className={styles.arrow} onClick={onNext} disabled={nextDisabled}>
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
