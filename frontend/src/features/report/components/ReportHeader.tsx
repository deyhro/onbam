/**
 * [features/report/components/ReportHeader.tsx] 마이페이지 리포트 공통 UI (디자인 시트 v3)
 * - ReportTitleBar: 상단 '뒤로 · OO님의 리포트 · (?) · 설정'. 물음표를 누르면 '리포트 보는 방법' 글래스 창
 * - MonthSwitcher: '11월 2026' 과 이전/다음 화살표 (월간은 한 달씩, 주간은 한 주씩 이동)
 * - WeekdayLabels: 달력 요일 줄 (일~토)
 * - ReportHelp: 물음표로 여닫는 '리포트 보는 방법' 창 (제목 바로 아래, 뒤 화면이 흐리게 비침)
 */
import { useEffect, useRef, type RefObject } from 'react'
import { ChevronLeftIcon, ChevronRightIcon, SettingsIcon } from '../../../components/common/icons'
import type { YearMonth } from '../reportMonth'
import styles from './ReportHeader.module.css'
import { RELIEF_FACES } from './EmotionReliefChart'

type TitleProps = {
  nickname: string
  onBack: () => void
  onSettings?: () => void
  helpOpen: boolean
  onHelp: () => void
  helpButtonRef: RefObject<HTMLButtonElement | null>
}

/** 상단 'OO님의 리포트' 제목 + 물음표(리포트 보는 방법) + 설정 버튼 */
export function ReportTitleBar({ nickname, onBack, onSettings, helpOpen, onHelp, helpButtonRef }: TitleProps) {
  return (
    <div className={styles.top}>
      <button type="button" aria-label="뒤로가기" className={styles.iconButton} onClick={onBack}>
        <ChevronLeftIcon size={22} />
      </button>
      <h1 className={styles.title}>{nickname}님의 리포트</h1>
      {/* 리포트 설명 버튼: 선 아이콘 물음표 (보이는 크기 18px, 누르는 영역 32px) */}
      <button ref={helpButtonRef} type="button" className={`${styles.help} ${helpOpen ? styles.helpOn : ''}`} aria-label="리포트 보는 방법" aria-expanded={helpOpen} onClick={onHelp}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.6 9.6a2.4 2.4 0 1 1 3.3 2.2c-.55.25-.9.75-.9 1.35v.45" />
          <circle cx="12" cy="16.5" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      </button>
      <button type="button" aria-label="설정" className={`${styles.iconButton} ${styles.settings}`} onClick={onSettings}>
        <SettingsIcon size={22} strokeWidth={1.7} />
      </button>
    </div>
  )
}

/** '리포트 보는 방법' 창: X, 물음표 또는 창 밖을 누르면 닫힙니다. */
export function ReportHelp({ onClose, helpButtonRef }: {
  onClose: () => void
  helpButtonRef: RefObject<HTMLButtonElement | null>
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutsidePress(event: PointerEvent) {
      if (!(event.target instanceof Node)) return
      if (panelRef.current?.contains(event.target) || helpButtonRef.current?.contains(event.target)) return
      onClose()
    }
    document.addEventListener('pointerdown', handleOutsidePress, true)
    return () => document.removeEventListener('pointerdown', handleOutsidePress, true)
  }, [helpButtonRef, onClose])

  return (
    <div ref={panelRef} className={styles.helpPanel} role="dialog" aria-label="리포트 보는 방법">
      <div className={styles.helpHead}>
        <strong>리포트 보는 방법</strong>
        <button type="button" aria-label="설명 닫기" className={styles.helpClose} onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <dl className={styles.helpList}>
        {/* 달력 점: 채팅을 통해 달라진 감정 상태 (그날 마지막 대화 기준) */}
        <div>
          <dt>악화 · 유지 · 완화</dt>
          <dd>
            달력의 점은 그날 밤토리와 채팅한 뒤 감정 상태가 어떻게 달라졌는지 보여줘요.
            <span className={styles.helpKey}><b><i className={`${styles.helpDot} ${styles.worse}`} />악화</b>채팅 끝 점수가 시작보다 10점 이상 내려갔어요.</span>
            <span className={styles.helpKey}><b><i className={`${styles.helpDot} ${styles.same}`} />유지</b>채팅 끝 점수가 시작과 10점 안쪽으로 비슷해요.</span>
            <span className={styles.helpKey}><b><i className={`${styles.helpDot} ${styles.better}`} />완화</b>채팅 끝 점수가 시작보다 10점 이상 올랐어요.</span>
          </dd>
        </div>
        <div><dt>수면 만족도</dt><dd>아침에 직접 매긴 지난밤 수면 점수예요.</dd></div>
        <div><dt>실천한 루틴</dt><dd>그날 실천한 취침 · 기상 루틴 수예요. 꺾쇠를 누르면 어떤 루틴을 했는지 볼 수 있어요.</dd></div>
        {/* 감정 완화 차트 읽는 법: 점수 구간별 표정 */}
        <div>
          <dt>감정 완화</dt>
          <dd>
            채팅 시작과 끝의 감정을 점수로 보여줘요. 10점 이상 오르면 완화, 10점 이상 내려가면 악화, 그 사이면 유지예요.
            <span className={styles.helpFaces}>
              {RELIEF_FACES.map((f) => (
                <span key={f.min}><img src={f.src} alt="" />{f.min}~{f.max}</span>
              ))}
            </span>
          </dd>
        </div>
        <div><dt>채팅 요약</dt><dd>그날 밤토리와 나눈 이야기를 짧게 정리했어요. 여러 번 대화했다면 대화마다 따로 남아요.</dd></div>
        <div><dt>AI 감정 분석</dt><dd>대화 속 감정 6가지를 처음(점선)과 마지막(실선)으로 비교해 마음이 어떻게 바뀌었는지 보여줘요.</dd></div>
      </dl>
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

/** '11월 2026' 글자와 오른쪽 이전/다음 화살표 (월간·주간 캘린더 공통) */
export function MonthSwitcher({ value, onPrev, onNext, prevLabel = '이전 달', nextLabel = '다음 달', nextDisabled = false }: MonthProps) {
  return (
    <div className={styles.month}>
      <span className={styles.monthLabel} aria-live="polite">
        {value.month}월 <span className={styles.year}>{value.year}</span>
      </span>
      <div className={styles.arrows}>
        <button type="button" aria-label={prevLabel} className={styles.iconButton} onClick={onPrev}>
          <ChevronLeftIcon size={18} />
        </button>
        <button type="button" aria-label={nextLabel} className={styles.iconButton} onClick={onNext} disabled={nextDisabled}>
          <ChevronRightIcon size={18} />
        </button>
      </div>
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
