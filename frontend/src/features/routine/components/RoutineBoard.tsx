/**
 * [features/routine/components/RoutineBoard.tsx] 루틴 화면 본문 (취침 전 루틴 / 기상 루틴 공용)
 * - 디자인 시트 "10 · 아침 활동 추천" 의 목록형 배치 (사진 없이 이모지 + 루틴 이름 카드)
 *   kind 'bed': 디자인 시트 "12-4 · 취침 루틴" 색 (별 하늘 + 달빛 번짐) + 달밤토리
 *   kind 'wake': 밝은 아침 하늘 (위→아래 연보라→살구 + 오른쪽 위 햇살) + 깐밤토리
 * - 위에서부터: 뒤로 가기 / 왼쪽 인사(닉네임 연동) · 오른쪽 토리와 그 아래 '+ 직접 추가' / 루틴 목록 / 아래 고정 '오늘은 건너뛰기'
 *   인사 문구는 아래로 붙여서 제목 마지막 줄이 '+ 직접 추가'와 같은 높이
 * - 목록만 스크롤 (인사 문구와 아래 버튼은 고정)
 * - 기본 목록은 직접 추가한 루틴부터 표시하며, 선택한 루틴은 저장한 순서를 따름
 * - 실행 화면에서는 오른쪽 버튼으로 완료를 전환하고 카드 본문에서 안내를 표시
 * - 직접 추가한 루틴은 오른쪽 ×로 삭제. 지우면 4초 동안 '되돌리기' 안내
 * - '오늘은 건너뛰기' → 메인 홈
 * - 값은 store/routine 에 저장 (취침/기상 따로, 완료 표시는 날짜가 바뀌면 초기화)
 */
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type PointerEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import StarSky from '../../../components/common/StarSky'
import { ChevronLeftIcon } from '../../../components/common/icons'
import { RECOMMENDED_ROUTINES, ROUTINE_TORI, type Routine, type RoutineKind } from '../../../constants/routines'
import { ROUTES } from '../../../constants/routes'
import { getRoutine, setDone, useRoutine } from '../../../store/routine'
import { getRoutineSelection, saveRoutineOrder, saveRoutineSelection, useRoutineSelection, useRoutineSelectionKey, type RoutineSelection } from '../../../store/routineSelection'
import { DEFAULT_NICKNAME, useStoredNickname } from '../../../store/nickname'
import { loadRoutinesFromServer, syncRoutineDone, syncRoutineOrder, syncRoutineSelection } from '../api'
import AddRoutineSheet from './AddRoutineSheet'
import RoutineGuideSheet from './RoutineGuideSheet'
import styles from './RoutineBoard.module.css'

const UNDO_MS = 4000 // 삭제 후 '되돌리기'를 보여주는 시간
const DRAG_HOLD_MS = 300
const DRAG_SLOP = 6

type CardGesture = {
  id: string
  input: 'pointer' | 'touch'
  contactId: number
  startX: number
  startY: number
  y: number
  frame: number
  timer: number
  active: boolean
}

const completionCheck = (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

const COPY: Record<RoutineKind, { greeting: string; title: string }> = {
  bed: { greeting: '오늘 하루도 수고했어요', title: '포근한 밤을 준비해요' },
  wake: { greeting: '좋은 아침이에요', title: '상쾌한 아침을 열어요' },
}

function routineList(kind: RoutineKind, custom: Routine[]) {
  return [...[...custom].reverse(), ...RECOMMENDED_ROUTINES[kind]]
}

function selectedRoutines(catalog: Routine[], selection: RoutineSelection) {
  if (!selection.manualOrder) return catalog.filter(item => selection.selectedIds.includes(item.id))
  const items = new Map(catalog.map(item => [item.id, item]))
  return selection.selectedIds.flatMap(id => items.get(id) ?? [])
}

export default function RoutineBoard({ kind }: { kind: RoutineKind }) {
  const location = useLocation()
  const storageKey = useRoutineSelectionKey(kind)
  return (
    <RoutineSession
      key={`${storageKey}:${location.key}`}
      kind={kind}
      storageKey={storageKey}
      managing={location.state?.manageRoutines === true}
    />
  )
}

function RoutineSession({ kind, storageKey, managing }: {
  kind: RoutineKind
  storageKey: string
  managing: boolean
}) {
  const navigate = useNavigate()
  const nickname = useStoredNickname()
  const displayName = nickname?.trim().replace(/님+$/, '') || DEFAULT_NICKNAME
  const routine = useRoutine(kind)
  const selection = useRoutineSelection(storageKey, kind)
  const selected = selectedRoutines(routineList(kind, selection.custom), selection)
  // A running session keeps its list even if settings are saved in another tab.
  const [running, setRunning] = useState(selected)
  const [draft, setDraft] = useState<RoutineSelection | null>(() =>
    selected.length ? null : { custom: selection.custom, selectedIds: [] })
  const [saveError, setSaveError] = useState(false)
  const tori = ROUTINE_TORI[kind]
  const copy = COPY[kind]
  const [open, setOpen] = useState<Routine | null>(null)
  const [adding, setAdding] = useState(false)

  // 화면에 들어오면 서버에 저장된 루틴·고른 순서·오늘 완료 표시를 불러와 기기 값과 합침
  // 기기에 고른 루틴이 없어 선택 화면으로 시작했는데 서버에는 있으면(예: 새 폰에서 로그인) 실천 화면으로 바꿈
  // (사용자가 이미 루틴을 고르기 시작했으면 그대로 둠)
  const startedEmpty = useRef(selected.length === 0)
  useEffect(() => {
    let active = true
    void loadRoutinesFromServer(kind).then(() => {
      if (!active || managing || !startedEmpty.current) return
      const latest = getRoutineSelection(kind)
      const chosen = selectedRoutines(routineList(kind, latest.custom), latest)
      if (!chosen.length) return
      setDraft(current => (current && current.selectedIds.length === 0 ? null : current))
      setRunning(chosen)
    })
    return () => {
      active = false
    }
  }, [kind, managing])

  const draftCatalog = draft ? routineList(kind, draft.custom) : []
  const draftSelected = draft ? selectedRoutines(draftCatalog, draft) : []
  let selectedIndex = 0
  const list = draft
    ? draftCatalog.map(item => draft.selectedIds.includes(item.id) ? draftSelected[selectedIndex++] : item)
    : managing ? selected : running
  const canReorder = !draft && list.length > 1
  const listRef = useRef<HTMLUListElement>(null)
  const drag = useRef<CardGesture | null>(null)
  const suppressClick = useRef(false)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  useEffect(() => {
    const container = listRef.current
    function trackTouch(event: TouchEvent) {
      const current = drag.current
      if (current?.input !== 'touch') return
      const touch = Array.from(event.changedTouches).find(item => item.identifier === current.contactId)
      if (!touch) return
      if (current.active) {
        // A non-passive listener lets active drags take over without blocking ordinary scrolling.
        if (event.cancelable) event.preventDefault()
        current.y = touch.clientY
      } else if (Math.hypot(touch.clientX - current.startX, touch.clientY - current.startY) > DRAG_SLOP) {
        window.clearTimeout(current.timer)
        drag.current = null
        suppressClick.current = true
      }
    }

    container?.addEventListener('touchmove', trackTouch, { passive: false })
    return () => {
      container?.removeEventListener('touchmove', trackTouch)
      if (drag.current) {
        window.clearTimeout(drag.current.timer)
        window.cancelAnimationFrame(drag.current.frame)
        drag.current = null
      }
    }
  }, [])

  // 직접 추가한 루틴 삭제 → 잠깐 '되돌리기' 안내
  const [undo, setUndo] = useState<{ item: Routine; index: number; selectedIndex: number } | null>(null)
  const undoTimer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(undoTimer.current), [])

  function clearUndo() {
    window.clearTimeout(undoTimer.current)
    setUndo(null)
  }

  function remove(item: Routine) {
    if (!draft) return
    setUndo({ item, index: draft.custom.indexOf(item), selectedIndex: draft.selectedIds.indexOf(item.id) })
    setDraft({
      ...draft,
      custom: draft.custom.filter(entry => entry.id !== item.id),
      selectedIds: draft.selectedIds.filter(id => id !== item.id),
    })
    window.clearTimeout(undoTimer.current)
    undoTimer.current = window.setTimeout(() => setUndo(null), UNDO_MS)
  }

  function undoRemove() {
    if (!undo || !draft) return
    const custom = [...draft.custom]
    custom.splice(undo.index, 0, undo.item)
    const selectedIds = [...draft.selectedIds]
    if (undo.selectedIndex !== -1) selectedIds.splice(undo.selectedIndex, 0, undo.item.id)
    setDraft({ ...draft, custom, selectedIds })
    clearUndo()
  }

  function add(label: string) {
    if (!draft) return
    const suffix = crypto.getRandomValues(new Uint32Array(4)).join('-')
    const item = { id: `${kind}-custom-${suffix}`, label }
    setDraft({ ...draft, custom: [...draft.custom, item] })
  }

  function closeDraft() {
    setDraft(null)
    setAdding(false)
    setSaveError(false)
    clearUndo()
  }

  function saveDraft() {
    if (!draft?.selectedIds.length) return
    const next = { ...draft, manualOrder: true as const }
    if (!saveRoutineSelection(storageKey, kind, next)) {
      setSaveError(true)
      return
    }
    // 직접 추가·삭제한 루틴과 고른 순서를 서버에도 반영 (POST / DELETE / PUT selection, 서버에 없으면 기기에만 저장)
    void syncRoutineSelection(kind, selection.custom, next.custom)
    if (!managing) setRunning(selectedRoutines(draftCatalog, next))
    closeDraft()
  }

  function selectItem(item: Routine) {
    if (!draft) return
    const ids = draft.selectedIds
    setDraft({ ...draft, selectedIds: ids.includes(item.id) ? ids.filter(id => id !== item.id) : [...ids, item.id] })
  }

  function reorder(from: string, to: string) {
    if (!canReorder || from === to) return
    const next = [...list]
    const fromIndex = next.findIndex(item => item.id === from)
    const toIndex = next.findIndex(item => item.id === to)
    if (fromIndex < 0 || toIndex < 0) return
    const [item] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, item)
    if (!saveRoutineOrder(storageKey, kind, next.map(entry => entry.id))) {
      setSaveError(true)
      return
    }
    if (!managing) setRunning(next)
    setSaveError(false)
    // 바뀐 순서를 서버에도 저장 (PUT /selection)
    void syncRoutineOrder(kind)
  }

  function targetAt(y: number) {
    const container = listRef.current
    if (!container) return null
    const bounds = container.getBoundingClientRect()
    const position = Math.max(bounds.top, Math.min(y, bounds.bottom))
    let target: string | null = null
    let nearest = Infinity
    for (const item of container.querySelectorAll<HTMLElement>('[data-reorder-id]')) {
      const rect = item.getBoundingClientRect()
      if (rect.bottom <= bounds.top || rect.top >= bounds.bottom) continue
      const distance = Math.abs(rect.top + rect.height / 2 - position)
      if (distance >= nearest) continue
      nearest = distance
      target = item.dataset.reorderId ?? null
    }
    return target
  }

  function activateDrag(current: CardGesture) {
    if (drag.current !== current || current.active) return
    current.active = true
    suppressClick.current = true
    setDraggingId(current.id)
    function track() {
      const container = listRef.current
      if (!container || drag.current !== current) return
      if (Math.abs(current.y - current.startY) > DRAG_SLOP) {
        const { top, bottom } = container.getBoundingClientRect()
        if (current.y < top + 28) container.scrollTop -= 8
        else if (current.y > bottom - 28) container.scrollTop += 8
      }
      current.frame = window.requestAnimationFrame(track)
    }

    current.frame = window.requestAnimationFrame(track)
  }

  function beginGesture(id: string, input: CardGesture['input'], contactId: number, x: number, y: number) {
    suppressClick.current = false
    const current = { id, input, contactId, startX: x, startY: y, y, frame: 0, timer: 0, active: false }
    drag.current = current
    if (input === 'touch') current.timer = window.setTimeout(() => activateDrag(current), DRAG_HOLD_MS)
  }

  function startPointer(event: PointerEvent<HTMLButtonElement>, id: string) {
    if (event.pointerType === 'touch' || event.button !== 0 || drag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    beginGesture(id, 'pointer', event.pointerId, event.clientX, event.clientY)
  }

  function stopDrag() {
    if (!drag.current) return
    window.clearTimeout(drag.current.timer)
    window.cancelAnimationFrame(drag.current.frame)
    drag.current = null
    setDraggingId(null)
  }

  function finishDrag(current: CardGesture, y: number) {
    const target = current.active && Math.abs(y - current.startY) > DRAG_SLOP ? targetAt(y) : null
    stopDrag()
    if (target) reorder(current.id, target)
  }

  function toggleCompletion(id: string) {
    const done = !getRoutine(kind).done.ids.includes(id)
    setDone(kind, id, done)
    // 서버에도 완료 표시 저장 (PUT /completions/{date}, 추천 루틴·직접 추가 루틴 모두)
    void syncRoutineDone(routineList(kind, selection.custom).find((item) => item.id === id), done)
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
            {copy.greeting}, {displayName}님
          </span>
          <h1 className={styles.title}>
            {tori.name}와 함께
            <br />
            {copy.title}
          </h1>
        </div>
        <div className={styles.toriColumn}>
          <img src={tori.image} alt="" className={styles.tori} />
          {draft && (
            <button type="button" className={styles.addButton} onClick={() => setAdding(true)}>
              + 직접 추가
            </button>
          )}
        </div>
      </header>

      <section className={styles.listArea} aria-label={draft ? '선택 가능한 루틴' : managing ? '선택한 루틴' : '오늘의 루틴'}>
        {!draft && (
          <div className={styles.progress}>
            <div className={styles.progressHeading}>
              <h2 className={styles.routineTitle}>{displayName}님의 {kind === 'bed' ? '취침' : '기상'} 루틴</h2>
              <span className={styles.progressCount} role="status">
                {list.filter(item => routine.done.ids.includes(item.id)).length}/{list.length} 완료
              </span>
            </div>
            <span>루틴을 마쳤다면 오른쪽 ○를 눌러주세요.</span>
          </div>
        )}
        <ul ref={listRef} className={`${styles.list} ${draft ? styles.editingList : ''}`}>
          {list.map((r) => {
            const done = !draft && routine.done.ids.includes(r.id)
            const chosen = draft?.selectedIds.includes(r.id) ?? false
            const isCustom = !RECOMMENDED_ROUTINES[kind].some(item => item.id === r.id)
            return (
              <li
                key={r.id}
                className={styles.item}
                data-reorder-id={canReorder ? r.id : undefined}
                data-dragging={draggingId === r.id ? true : undefined}
              >
                <button
                  type="button"
                  aria-pressed={draft ? chosen : undefined}
                  onClick={event => {
                    if (canReorder && suppressClick.current && event.detail !== 0) {
                      suppressClick.current = false
                      return
                    }
                    if (draft) selectItem(r)
                    else setOpen(r)
                  }}
                  {...(canReorder ? {
                    onPointerDown: event => startPointer(event, r.id),
                    onPointerMove: event => {
                      const current = drag.current
                      if (current?.input !== 'pointer' || current.contactId !== event.pointerId) return
                      current.y = event.clientY
                      if (Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > DRAG_SLOP) activateDrag(current)
                    },
                    onPointerUp: event => {
                      const current = drag.current
                      if (current?.input === 'pointer' && current.contactId === event.pointerId) finishDrag(current, event.clientY)
                    },
                    onLostPointerCapture: event => {
                      if (drag.current?.input === 'pointer' && drag.current.contactId === event.pointerId) stopDrag()
                    },
                    onTouchStart: event => {
                      const touch = event.changedTouches[0]
                      if (touch && !drag.current) beginGesture(r.id, 'touch', touch.identifier, touch.clientX, touch.clientY)
                    },
                    onTouchEnd: event => {
                      const current = drag.current
                      if (current?.input !== 'touch') return
                      const touch = Array.from(event.changedTouches).find(item => item.identifier === current.contactId)
                      if (!touch) return
                      if (current.active && event.cancelable) event.preventDefault()
                      finishDrag(current, touch.clientY)
                    },
                    onTouchCancel: () => {
                      if (drag.current?.input === 'touch') stopDrag()
                    },
                    onContextMenu: event => event.preventDefault(),
                    onDragStart: event => event.preventDefault(),
                    onKeyDown: event => {
                      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
                      event.preventDefault()
                      const index = list.findIndex(item => item.id === r.id)
                      const target = list[index + (event.key === 'ArrowUp' ? -1 : 1)]
                      if (target) reorder(r.id, target.id)
                    },
                  } satisfies ButtonHTMLAttributes<HTMLButtonElement> : {})}
                  className={`${styles.row} ${done ? styles.done : ''} ${chosen ? styles.chosen : ''} ${isCustom || !draft ? styles.withRemove : ''} ${canReorder ? styles.reorderable : ''}`}
                >
                  <span className={styles.emoji} aria-hidden="true">
                    {isCustom ? <img className={styles.customIcon} src={tori.image} alt="" /> : r.emoji}
                  </span>
                  <span className={styles.rowLabel}>{r.label}</span>
                  {chosen && <span className={styles.rowStatus}>선택됨</span>}
                </button>
                {!draft && (
                  <button
                    type="button"
                    className={styles.completionButton}
                    aria-label={`${r.label} 실천 완료`}
                    aria-pressed={done}
                    onClick={() => {
                      if (!drag.current?.active) toggleCompletion(r.id)
                    }}
                  >
                    {done ? <span className={styles.check}>{completionCheck}</span> : <span className={styles.emptyCheck} aria-hidden="true" />}
                  </button>
                )}
                {draft && isCustom && (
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
        {saveError && <p className={styles.selectionNote} role="alert">루틴을 저장하지 못했어요. 다시 시도해 주세요.</p>}
        {draft && (
          <>
            <p className={styles.selectionNote}>실천할 루틴을 1개 이상 선택해 주세요. 3개를 권장해요.</p>
            <button type="button" className={`${styles.submit} ${styles.selectionAction} ${styles.selectionSave}`} disabled={!draft.selectedIds.length} onClick={saveDraft}>
              선택한 루틴 저장
            </button>
            {managing && <button type="button" className={styles.skip} onClick={closeDraft}>변경 취소</button>}
          </>
        )}
        {managing && !draft && (
          <button type="button" className={`${styles.submit} ${styles.selectionAction}`} onClick={() => {
            stopDrag()
            setDraft({ ...selection, selectedIds: selected.map(item => item.id) })
          }}>
            루틴 변경
          </button>
        )}
        {!managing && (
          <button type="button" className={styles.skip} onClick={() => navigate(ROUTES.HOME)}>
            오늘은 건너뛰기
          </button>
        )}
      </div>

      {undo && (
        <div className={styles.toast} role="status">
          <span className={styles.toastText}>‘{undo.item.label}’ 삭제했어요</span>
          <button type="button" className={styles.toastUndo} onClick={undoRemove}>
            되돌리기
          </button>
        </div>
      )}

      {open && (
        <RoutineGuideSheet
          kind={kind}
          routine={open}
          nickname={nickname?.trim() ? nickname : `${displayName}님`}
          onClose={() => setOpen(null)}
        />
      )}
      {adding && draft && <AddRoutineSheet kind={kind} custom={draft.custom} onAdd={add} onRemove={remove} onClose={() => setAdding(false)} />}
    </main>
  )
}
