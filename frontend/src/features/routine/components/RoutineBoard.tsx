/**
 * [features/routine/components/RoutineBoard.tsx] 루틴 화면 본문 (취침 전 루틴 / 기상 루틴 공용)
 * - 디자인 시트 v3 "취침 루틴 · 기상 루틴" (고르기 화면 / 실천하기 화면) + v4 효과
 *   kind 'bed': 별 하늘 + 달빛 번짐 + 그레인(v4) + 달밤토리 / kind 'wake': 밝은 아침빛 + 햇살 + 깐밤토리
 * - 화면 두 가지
 *   1) 고르기: 아직 고른 루틴이 없거나 '루틴 바꾸기'를 눌렀을 때
 *      · 줄을 눌러 고름 (동그라미 체크). 위에 'N개 골랐어요'
 *      · '+ 직접 추가' → 이모지 + 루틴 이름 입력 팝업. 추가한 루틴은 목록 맨 위에 붙고 바로 선택됨
 *      · 직접 추가한 루틴은 오른쪽 휴지통 → '삭제할까요?' 확인 후 삭제
 *      · 'N개로 시작하기' → 고른 루틴을 저장하고 실천하기 화면으로
 *   2) 실천하기: 고른 루틴을 저장해 둔 뒤 들어오면 바로 이 화면
 *      · 줄을 누르면 완료 표시 (v4: 동그라미가 눌렸다 튀어오르며 채워지고 글자에 줄이 그어짐)
 *      · 위에 'N / M 완료'. 같은 값이 메인 홈 수면 계획 줄에도 보임 (store/routine · routineSelection)
 *      · '방법' → 토리가 방법을 알려주는 팝업 (RoutineGuideSheet)
 *      · '고른 루틴' 줄의 '루틴 바꾸기' → 고르기 화면
 *      · 취침: 아래 '밤토리와 대화하기' → 메인 홈으로 돌아가며 채팅창이 올라옴 / 기상: '홈으로'
 * - 고른 루틴 · 직접 추가한 루틴은 기기에 저장 (store/routineSelection)하고 서버에도 저장 (features/routine/api.ts)
 *   · 화면에 들어올 때: 서버 루틴 · 고른 순서 · 오늘 완료 표시를 불러와 합침 (GET)
 *   · 'N개로 시작하기': 추가 · 삭제한 루틴과 고른 순서를 저장 (POST / DELETE / PUT selection)
 *   · 완료 체크: PUT completions (서버가 꺼져 있으면 기기에만 저장)
 * - 완료 표시는 store/routine (루틴 하루가 바뀌면 = 그날 기상 시간 1시간 전에 0 부터)
 * - 순서 바꾸기(드래그)는 쓰지 않음: 고르기 화면에서 누른 순서가 곧 루틴 순서
 */
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import StarSky from '../../../components/common/StarSky'
import BottomSheet from '../../../components/common/BottomSheet'
import { ChatIcon, ChevronLeftIcon } from '../../../components/common/icons'
import { RECOMMENDED_ROUTINES, ROUTINE_TORI, type Routine, type RoutineKind } from '../../../constants/routines'
import { ROUTES } from '../../../constants/routes'
import { getRoutine, setDone, useRoutine } from '../../../store/routine'
import { getRoutineSelection, recordRoutineCompletion, routineList, saveRoutineSelection, selectedRoutines, useRoutineSelection, useRoutineSelectionKey, type RoutineSelection } from '../../../store/routineSelection'
import { DEFAULT_NICKNAME, useStoredNickname } from '../../../store/nickname'
import { loadRoutinesFromServer, syncRoutineDone, syncRoutineSelection } from '../api'
import { transitionPage } from '../../../app/pageTransition'
import AddRoutineSheet from './AddRoutineSheet'
import RoutineGuideSheet from './RoutineGuideSheet'
import styles from './RoutineBoard.module.css'

// 동그라미 안 체크 표시
const checkMark = (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

// 휴지통 (직접 추가한 루틴 삭제)
const trashIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />
  </svg>
)

// 화면 문구 (취침 / 기상)
const COPY: Record<RoutineKind, {
  pickGreeting: string; pickTitle: string; pickGuide: string
  runGreeting: string; runLabel: string
}> = {
  bed: {
    pickGreeting: '오늘 하루도 수고했어요', pickTitle: '포근한 밤을 준비해요.', pickGuide: '오늘 밤 할 루틴을 골라주세요.',
    runGreeting: '오늘 하루 수고 많았어요.', runLabel: '오늘 밤 루틴',
  },
  wake: {
    pickGreeting: '잘 잤어요', pickTitle: '상쾌하게 하루를 시작해요.', pickGuide: '오늘 할 기상 루틴을 골라주세요.',
    runGreeting: '잘 잤어요?', runLabel: '오늘 기상 루틴',
  },
}

export default function RoutineBoard({ kind }: { kind: RoutineKind }) {
  const location = useLocation()
  const navigationType = useNavigationType()
  const storageKey = useRoutineSelectionKey(kind)
  const slideIn = navigationType === 'PUSH' && location.state?.slideIn === true
  const coverHome = slideIn && location.state?.coverHome === true
  const session = <RoutineSession key={`${storageKey}:${location.key}`} kind={kind} storageKey={storageKey} coverHome={coverHome} />
  return slideIn && !coverHome ? <div className="page-slide-viewport">{session}</div> : session
}

function RoutineSession({ kind, storageKey, coverHome }: { kind: RoutineKind; storageKey: string; coverHome: boolean }) {
  const navigate = useNavigate()
  const nickname = useStoredNickname()
  const displayName = nickname?.trim().replace(/님+$/, '') || DEFAULT_NICKNAME
  const routine = useRoutine(kind)
  const selection = useRoutineSelection(storageKey, kind)
  const selected = selectedRoutines(routineList(kind, selection.custom), selection)
  // draft: 고르기 화면에서 고치는 중인 값 (null 이면 실천하기 화면). 고른 루틴이 없으면 고르기부터
  const [draft, setDraft] = useState<RoutineSelection | null>(() =>
    selected.length ? null : { custom: selection.custom, selectedIds: [] })
  const [saveError, setSaveError] = useState(false)
  const [open, setOpen] = useState<Routine | null>(null) // '방법' 팝업
  const [adding, setAdding] = useState(false) // 직접 추가 팝업
  const [removing, setRemoving] = useState<Routine | null>(null) // 삭제 확인 팝업
  const tori = ROUTINE_TORI[kind]
  const copy = COPY[kind]

  // 화면에 들어오면 서버에 저장된 루틴 · 고른 순서 · 오늘 완료 표시를 불러와 기기 값과 합침 (서버가 꺼져 있으면 넘어감)
  // 기기에 고른 루틴이 없어 고르기 화면으로 시작했는데 서버에는 있으면 (예: 새 폰에서 로그인) 실천하기 화면으로 바꿈
  // (사용자가 그 사이 이미 루틴을 고르기 시작했으면 그대로 둠)
  const startedEmpty = useRef(selected.length === 0)
  useEffect(() => {
    let active = true // 화면을 벗어난 뒤 늦게 온 응답은 무시
    void loadRoutinesFromServer(kind).then((items) => {
      if (!active || !items) return // 서버가 꺼져 있었으면 바뀐 것 없음
      const latest = getRoutineSelection(kind)
      // 고르기 화면을 열어 둔 사이 서버에서 온 직접 추가 루틴 · 서버 번호를 고치는 중인 목록에도 반영
      // (안 하면 '시작하기' 때 그 루틴이 지워지거나, 서버 번호가 없어 같은 루틴을 또 올림)
      setDraft((current) => {
        if (!current) return current
        const latestById = new Map(latest.custom.map((item) => [item.id, item]))
        const kept = current.custom.map((item) => latestById.get(item.id) ?? item)
        const fromServer = latest.custom.filter((item) => !current.custom.some((entry) => entry.id === item.id))
        return { ...current, custom: [...kept, ...fromServer] }
      })
      if (!startedEmpty.current) return
      if (!selectedRoutines(routineList(kind, latest.custom), latest).length) return
      setDraft((current) => (current && current.selectedIds.length === 0 ? null : current))
    })
    return () => {
      active = false
    }
  }, [kind])

  const draftCatalog = draft ? routineList(kind, draft.custom) : []
  const doneCount = selected.filter((item) => routine.done.ids.includes(item.id)).length

  /** 줄을 눌러 고르기 / 빼기 */
  function selectItem(item: Routine) {
    if (!draft) return
    const ids = draft.selectedIds
    setDraft({ ...draft, selectedIds: ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id] })
  }

  /** 직접 추가: 목록 맨 위에 붙이고 바로 선택 (이모지는 없으면 빈칸) */
  function add(label: string, emoji: string) {
    if (!draft) return
    const suffix = crypto.getRandomValues(new Uint32Array(4)).join('-')
    const item: Routine = { id: `${kind}-custom-${suffix}`, label, ...(emoji ? { emoji } : {}) }
    setDraft({ ...draft, custom: [...draft.custom, item], selectedIds: [item.id, ...draft.selectedIds] })
  }

  /** 직접 추가한 루틴 삭제 (확인 팝업에서 '삭제'를 눌렀을 때) */
  function remove(item: Routine) {
    if (!draft) return
    setDraft({
      ...draft,
      custom: draft.custom.filter((entry) => entry.id !== item.id),
      selectedIds: draft.selectedIds.filter((id) => id !== item.id),
    })
  }

  /** 'N개로 시작하기': 고른 순서대로 저장하고 실천하기 화면으로 */
  function saveDraft() {
    if (!draft?.selectedIds.length) return
    const next = { ...draft, selectedIds: selectedRoutines(draftCatalog, draft).map((item) => item.id), manualOrder: true as const }
    if (!saveRoutineSelection(storageKey, kind, next)) {
      setSaveError(true)
      return
    }
    // 직접 추가 · 삭제한 루틴과 고른 순서를 서버에도 반영 (POST / DELETE / PUT selection, 서버가 꺼져 있으면 기기에만 저장)
    // [12/3 추가] 서버 저장이 끝나면 서버 상태(완료 표시 등)를 한 번 더 받아와 화면을 맞춤
    //   예) 오늘 실천하고 지운 루틴을 같은 이름으로 다시 추가 → 서버가 '오늘 완료'를 이어받음 → 화면에도 바로 체크
    //   null : 서버 저장 실패(서버 꺼짐 등) → 받아올 것이 없으니 넘어감
    void syncRoutineSelection(kind, selection.custom, next.custom).then((result) => {
      if (result !== null) void loadRoutinesFromServer(kind)
    })
    setSaveError(false)
    setDraft(null)
  }

  /** 실천하기: 완료 표시 / 취소 */
  function toggleCompletion(item: Routine) {
    const done = !getRoutine(kind).done.ids.includes(item.id)
    recordRoutineCompletion(kind, item.id, done)
    setDone(kind, item.id, done)
    // 서버에도 완료 표시 저장 (PUT /completions/{date}, 추천 루틴 · 직접 추가 루틴 모두)
    // 최신 저장값에서 찾음 → 화면에 들어온 뒤 서버 번호를 받은 직접 추가 루틴도 저장됨
    void syncRoutineDone(routineList(kind, getRoutineSelection(kind).custom).find((entry) => entry.id === item.id), done)
  }

  // 뒤로 가기: '루틴 바꾸기'로 들어온 고르기 화면이면 실천하기로, 아니면 이전 화면
  const goBack = () => {
    if (draft && selected.length) {
      setDraft(null)
      setSaveError(false)
      return
    }
    transitionPage('exit', () => {
      if (window.history.length > 1) navigate(-1)
      else navigate(ROUTES.HOME)
    })
  }

  const goHome = (openChat = false) => {
    transitionPage('exit', () => navigate(ROUTES.HOME, { state: openChat ? { openChat: true } : null }))
  }

  return (
    <main className={`screen ${styles.page} ${styles[kind]}`} data-page-exit data-home-cover={coverHome || undefined}>
      {/* 배경: 하늘 그림은 그대로, 취침은 위에 그레인 한 겹 (v4) */}
      {kind === 'bed' ? (
        <>
          <StarSky score={60} glow="soft" className={styles.sky} />
          <div className={`${styles.glow} ${styles.glowLeft}`} aria-hidden="true" />
          <div className={`${styles.glow} ${styles.glowRight}`} aria-hidden="true" />
          <div className="grain" aria-hidden="true" />
        </>
      ) : (
        <div className={styles.sun} aria-hidden="true" />
      )}
      {/* 밤토리: 고르기 · 실천하기 모두 같은 자리 (다른 글자 위치에 영향 없음) */}
      <img src={tori.image} alt={tori.name} className={styles.tori} />

      <header className={styles.header}>
        <div className={styles.topBar}>
          <button type="button" aria-label="뒤로 가기" className={styles.iconButton} onClick={goBack}>
            <ChevronLeftIcon size={22} />
          </button>
        </div>
        {/* 높이 96 을 유지하고 글자는 아래 정렬 (두 화면의 글자 위치가 같게) */}
        <div className={styles.heading}>
          {draft ? (
            <div>
              <span className={styles.greeting}>{copy.pickGreeting}, {displayName}님.</span>
              <p className={styles.title}>{tori.name}와 함께<br />{copy.pickTitle}</p>
            </div>
          ) : (
            <p className={styles.title}>{displayName}님,<br />{copy.runGreeting}</p>
          )}
        </div>
      </header>

      {draft ? (
        <>
          {/* 고르기: 고른 개수 */}
          <section className={styles.count} aria-live="polite">
            <div className={`${styles.countLine} ${styles.countTight}`}><strong>{draft.selectedIds.length}</strong><span>개 골랐어요.</span></div>
            <p className={styles.countSub}>{copy.pickGuide}</p>
          </section>

          {/* 목록 머리글: 오른쪽에 직접 추가 */}
          <div className={styles.listHead}>
            <span>추천 루틴</span>
            <button type="button" className={styles.addButton} onClick={() => setAdding(true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              직접 추가
            </button>
          </div>

          {/* 루틴 목록: 상자 없이 줄과 선 (목록만 스크롤). 직접 추가한 루틴이 맨 위 */}
          <ul className={styles.list} aria-label="고를 수 있는 루틴">
            {draftCatalog.map((item) => {
              const chosen = draft.selectedIds.includes(item.id)
              const isCustom = !RECOMMENDED_ROUTINES[kind].some((entry) => entry.id === item.id)
              return (
                <li key={item.id} className={styles.pickRow}>
                  <button type="button" className={styles.pickButton} aria-pressed={chosen} onClick={() => selectItem(item)}>
                    <span className={`${styles.circle} ${chosen ? styles.circleOn : ''}`} aria-hidden="true">{chosen && checkMark}</span>
                    <span className={styles.emoji} aria-hidden="true">{item.emoji ?? ''}</span>
                    <span className={styles.label}>{item.label}</span>
                  </button>
                  {isCustom && (
                    <button type="button" className={styles.remove} aria-label={`${item.label} 삭제`} onClick={() => setRemoving(item)}>
                      {trashIcon}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>

          <div className={styles.footer}>
            {saveError && <p className={styles.note} role="alert">루틴을 저장하지 못했어요. 다시 시도해 주세요.</p>}
            <button type="button" className={styles.primary} disabled={!draft.selectedIds.length} onClick={saveDraft}>
              {draft.selectedIds.length ? `${draft.selectedIds.length}개로 시작하기` : '루틴을 골라주세요'}
            </button>
          </div>
        </>
      ) : (
        <>
          {/* 실천하기: 완료 개수 */}
          <section className={styles.count} aria-label={`${copy.runLabel} 진행`}>
            <p className={styles.countSub}>{copy.runLabel}</p>
            <div className={styles.countLine} role="status"><strong>{doneCount}</strong><span>/ {selected.length} 완료</span></div>
          </section>

          <section className={styles.runArea} aria-label={copy.runLabel}>
            <div className={styles.runHead}>
              <span>고른 루틴 {selected.length}개</span>
              <button type="button" className={styles.changeButton} onClick={() => setDraft({ ...selection, selectedIds: selected.map((item) => item.id) })}>
                루틴 바꾸기
              </button>
            </div>
            <ul className={styles.list}>
              {selected.map((item) => {
                const done = routine.done.ids.includes(item.id)
                return (
                  <li key={item.id} className={`${styles.runRow} ${done ? styles.done : ''}`}>
                    {/* 줄 전체가 완료 체크 (누르는 동안 동그라미가 살짝 작아졌다가 튀어오름) */}
                    <label className={styles.runLabel}>
                      <input type="checkbox" className="sr-only" checked={done} onChange={() => toggleCompletion(item)} />
                      <span className={`${styles.circle} ${styles.runCircle}`} aria-hidden="true">{checkMark}</span>
                      <span className={`${styles.emoji} ${styles.runEmoji}`} aria-hidden="true">{item.emoji ?? ''}</span>
                      <span className={styles.runText}>{item.label}</span>
                    </label>
                    {!done && (
                      <button type="button" className={styles.how} aria-label={`${item.label} 방법 보기`} onClick={() => setOpen(item)}>
                        방법
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>

          <div className={styles.footer}>
            {kind === 'bed' ? (
              // 대화하기: 메인 홈으로 돌아가며 채팅창이 올라옴 (HomePage 가 state.openChat 을 보고 엶)
              <button type="button" className={styles.primary} onClick={() => goHome(true)}>
                <ChatIcon size={20} strokeWidth={2} />
                밤토리와 대화하기
              </button>
            ) : (
              <button type="button" className={styles.primary} onClick={() => goHome()}>
                홈으로
              </button>
            )}
          </div>
        </>
      )}

      {open && (
        <RoutineGuideSheet
          kind={kind}
          routine={open}
          nickname={nickname?.trim() ? nickname : `${displayName}님`}
          onClose={() => setOpen(null)}
        />
      )}
      {adding && draft && (
        <AddRoutineSheet
          kind={kind}
          existingLabels={draftCatalog.map((item) => item.label)} // [12/3 추가] 같은 이름 막기용 (추천 + 직접 추가, 지금 고르기 목록 기준)
          onAdd={(label, emoji) => {
            add(label, emoji)
            setAdding(false)
          }}
          onClose={() => setAdding(false)}
        />
      )}
      {removing && (
        <BottomSheet label="루틴 삭제" title="루틴을 삭제할까요?" onClose={() => setRemoving(null)} className={`${styles.sheet} ${styles[kind]}`}>
          <div className={styles.sheetBody}>
            <p className={styles.sheetText}>‘{removing.label}’ 루틴을 목록에서 지워요.</p>
            <button type="button" className={`${styles.primary} ${styles.danger}`} onClick={() => {
              remove(removing)
              setRemoving(null)
            }}>
              삭제
            </button>
          </div>
        </BottomSheet>
      )}
    </main>
  )
}
