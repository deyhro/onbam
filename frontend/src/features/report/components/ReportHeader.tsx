/**
 * [features/report/components/ReportHeader.tsx] 마이페이지 리포트 공통 UI
 * - ReportTabs: 상단 '감정 / 수면 만족도' 탭 + 설정 버튼
 * - MonthSwitcher: '2026년 10월' 과 이전/다음 달 버튼
 * - WeekdayLabels: 달력 요일 줄 (일~토)
 */
import { ChevronLeftIcon, ChevronRightIcon, SettingsIcon } from '../../../components/common/icons'
import styles from './ReportHeader.module.css'

export type ReportTab = 'emotion' | 'sleep'

type TabsProps = {
  active: ReportTab
  onChange?: (tab: ReportTab) => void
  onSettings?: () => void
}

export function ReportTabs({ active, onChange, onSettings }: TabsProps) {
  const tabs: { id: ReportTab; label: string }[] = [
    { id: 'emotion', label: '감정' },
    { id: 'sleep', label: '수면 만족도' },
  ]
  return (
    <div className={styles.top}>
      <h1 className="sr-only">나의 리포트 – {active === 'emotion' ? '감정' : '수면 만족도'}</h1>
      <nav aria-label="리포트 종류" className={styles.tabs}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-current={active === t.id ? 'page' : undefined}
            className={`${styles.tab} ${active === t.id ? styles.tabActive : ''}`}
            onClick={() => onChange?.(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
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
