/**
 * [features/routine/components/RoutineBoard.tsx] 루틴 화면 본문 (취침 전 루틴 / 기상 루틴 공용)
 * - 디자인 시트 "10 · 아침 활동 추천" 의 목록형 배치 (사진 없이 이모지 + 루틴 이름 카드)
 *   kind 'bed': 디자인 시트 "12-4 · 취침 루틴" 색 (별 하늘 + 달빛 번짐) + 달밤토리
 *   kind 'wake': 밝은 아침 하늘 (위→아래 연보라→살구 + 오른쪽 위 햇살) + 깐밤토리
 * - 위에서부터: 뒤로 가기 / 왼쪽 인사(닉네임 연동) · 오른쪽 토리와 그 아래 '+ 직접 추가' / 루틴 목록 / 아래 고정 '오늘은 건너뛰기'
 *   인사 문구는 아래로 붙여서 제목 마지막 줄이 '+ 직접 추가'와 같은 높이
 * - 목록만 스크롤 (인사 문구와 아래 버튼은 고정)
 * - 직접 추가한 루틴은 목록 맨 위, 그 아래 추천 루틴
 * - 루틴을 누르면 토리가 방법을 알려 주는 팝업(RoutineGuideSheet) → 팝업을 닫으면 그 루틴은 완료 (어둡게 칠하고 노란 체크)
 * - 직접 추가한 루틴은 오른쪽 ×로 삭제. 지우면 4초 동안 '되돌리기' 안내
 * - '오늘은 건너뛰기' → 메인 홈
 * - 값은 store/routine 에 저장 (취침/기상 따로, 완료 표시는 날짜가 바뀌면 초기화)
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import StarSky from '../../../components/common/StarSky'
import { ChevronLeftIcon } from '../../../components/common/icons'
import { CUSTOM_EMOJI, RECOMMENDED_ROUTINES, ROUTINE_TORI, type Routine, type RoutineKind } from '../../../constants/routines'
import { ROUTES } from '../../../constants/routes'
import { removeCustom, restoreRoutine, setDone, useRoutine, type RoutineState } from '../../../store/routine'
import { useNickname } from '../../../store/nickname'
import AddRoutineSheet from './AddRoutineSheet'
import RoutineGuideSheet from './RoutineGuideSheet'
import styles from './RoutineBoard.module.css'

const UNDO_MS = 4000 // 삭제 후 '되돌리기'를 보여주는 시간

const COPY: Record<RoutineKind, { greeting: string; title: string }> = {
  bed: { greeting: '오늘 하루도 수고했어요', title: '포근한 밤을 준비해요' },
  wake: { greeting: '좋은 아침이에요', title: '상쾌한 아침을 열어요' },
}

export default function RoutineBoard({ kind }: { kind: RoutineKind }) {
  const navigate = useNavigate()
  const nickname = useNickname()
  const routine = useRoutine(kind)
  const tori = ROUTINE_TORI[kind]
  const copy = COPY[kind]
  const [open, setOpen] = useState<Routine | null>(null)
  const [adding, setAdding] = useState(false)

  // 직접 추가한 루틴(최근 것부터)을 맨 위에
  const list = [...[...routine.custom].reverse(), ...RECOMMENDED_ROUTINES[kind]]
  const customIds = new Set(routine.custom.map((r) => r.id))

  // 직접 추가한 루틴 삭제 → 잠깐 '되돌리기' 안내
  const [undo, setUndo] = useState<{ label: string; before: RoutineState } | null>(null)
  const undoTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(undoTimer.current), [])

  const remove = (r: Routine) => {
    const before = removeCustom(kind, r.id)
    setUndo({ label: r.label, before })
    window.clearTimeout(undoTimer.current)
    undoTimer.current = window.setTimeout(() => setUndo(null), UNDO_MS)
  }

  const undoRemove = () => {
    if (!undo) return
    restoreRoutine(kind, undo.before)
    window.clearTimeout(undoTimer.current)
    setUndo(null)
  }

  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate(ROUTES.HOME))

  return (
    <main className={`screen ${styles.page} ${styles[kind]}`}>
      {kind === 'bed' ? (
        <>
          <StarSky score={60} glow="soft" className={styles.sky} />
          <div className={`${styles.glow} ${styles.glowLeft}`} aria-hidden="true" />
          <div className={`${styles.glow} ${styles.glowRight}`} aria-hidden="true" />
        </>
      ) : (
        <div className={styles.sun} aria-hidden="true" />
      )}

      <div className={styles.topBar}>
        <button type="button" aria-label="뒤로 가기" className={styles.iconButton} onClick={goBack}>
          <ChevronLeftIcon size={24} />
        </button>
      </div>

      <header className={styles.heading}>
        <div className={styles.headingText}>
          <span className={styles.greeting}>
            {copy.greeting}, {nickname}님
          </span>
          <h1 className={styles.title}>
            {tori.name}와 함께
            <br />
            {copy.title}
          </h1>
        </div>
        <div className={styles.toriColumn}>
          <img src={tori.image} alt="" className={styles.tori} />
          <button type="button" className={styles.addButton} onClick={() => setAdding(true)}>
            + 직접 추가
          </button>
        </div>
      </header>

      <section className={styles.listArea} aria-label="오늘의 루틴">

        <ul className={styles.list}>
          {list.map((r) => {
            const done = routine.done.ids.includes(r.id)
            const isCustom = customIds.has(r.id)
            return (
              <li key={r.id} className={styles.item}>
                <button
                  type="button"
                  className={`${styles.row} ${done ? styles.done : ''} ${isCustom ? styles.withRemove : ''}`}
                  onClick={() => setOpen(r)}
                >
                  <span className={styles.emoji} aria-hidden="true">
                    {r.emoji ?? CUSTOM_EMOJI[kind]}
                  </span>
                  <span className={styles.rowLabel}>{r.label}</span>
                  {done && (
                    <span className={styles.check}>
                      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                      <span className="sr-only">완료</span>
                    </span>
                  )}
                </button>
                {isCustom && (
                  <button type="button" aria-label={`${r.label} 삭제`} className={styles.remove} onClick={() => remove(r)}>
                    <span aria-hidden="true">×</span>
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </section>

      <div className={styles.footer}>
        <button type="button" className={styles.skip} onClick={() => navigate(ROUTES.HOME)}>
          오늘은 건너뛰기
        </button>
      </div>

      {undo && (
        <div className={styles.toast} role="status">
          <span className={styles.toastText}>‘{undo.label}’ 삭제했어요</span>
          <button type="button" className={styles.toastUndo} onClick={undoRemove}>
            되돌리기
          </button>
        </div>
      )}

      {open && (
        <RoutineGuideSheet
          kind={kind}
          routine={open}
          onClose={() => {
            setDone(kind, open.id, true)
            setOpen(null)
          }}
        />
      )}
      {adding && <AddRoutineSheet kind={kind} custom={routine.custom} onRemove={remove} onClose={() => setAdding(false)} />}
    </main>
  )
}
