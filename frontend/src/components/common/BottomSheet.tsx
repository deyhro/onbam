/**
 * [components/common/BottomSheet.tsx] 바텀시트
 * - 화면 아래에서 올라오는 시트 (음성 챗봇 ½, 텍스트 챗봇 85%, 수면 만족도 40%, 시간 변경/밤토리 선택 팝업)
 * - height: 시트 높이 (px 또는 %). 생략하면 내용 높이만큼
 *   (px 로 주면 아래 안전 영역(--safe-bottom)만큼 더 높아지고, 맨 아래에 그만큼 빈 공간을 둬서 내용이 내비게이션 바에 가리지 않음)
 * - dim: 뒤 배경을 어둡게 하는 정도
 * - onClose: 넘기면 닫을 수 있는 시트가 됨
 *   · 뒤 배경(어두운 부분)을 누르면 닫힘
 *   · 상단 손잡이(터치 바) 줄을 잡고 아래로 끌어내리면 닫힘 (조금만 끌면 제자리로)
 *     손잡이 줄은 시트 너비 전체 · 높이 28px 이라 손가락으로 쉽게 잡힘
 *   · 안드로이드 뒤로가기 버튼을 누르면 닫힘 (native/backButton)
 *   · 닫힐 때는 아래로 내려가는 애니메이션 뒤에 onClose 호출
 * - 손잡이 위치는 모든 시트에서 같음 (시트 맨 위에서 손잡이 줄 28px, 그 가운데에 손잡이)
 *   → 각 시트의 내용은 손잡이 줄 바로 아래부터 시작하므로 시트별 위쪽 여백(padding-top)은 0 으로 둠
 * - 부모 요소가 position: relative 여야 함 (.screen 클래스가 이미 relative)
 * - title: 넘기면 디자인 시트 v3 시트 모양 (위 모서리 20 · 그림자 없음 · 제목 + 오른쪽 위 X 닫기)
 *   X 를 누르면 손잡이를 끌어내린 것과 똑같이 아래로 내려가며 닫힘 (onClose 가 있을 때만 X 가 보임)
 *   채팅 시트처럼 title 을 안 넘기면 예전 모양 그대로
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { pushBackHandler } from '../../native'
import styles from './BottomSheet.module.css'

const CLOSE_DISTANCE = 90 // 이 거리(px) 이상 끌어내리면 닫힘
const CLOSE_MS = 260 // 닫힘 애니메이션 시간

type Props = {
  label: string
  title?: string // v3 시트 제목 (넘기면 제목 줄 + X 닫기)
  height?: number | string
  dim?: 'normal' | 'strong'
  showHandle?: boolean
  showCloseButton?: boolean
  skipEntrance?: boolean
  instantClose?: boolean
  onClose?: () => void
  onCloseStart?: () => void
  className?: string
  style?: CSSProperties
  children: ReactNode
}

export default function BottomSheet({
  label,
  title,
  height,
  dim = 'normal',
  showHandle = true,
  showCloseButton = false,
  skipEntrance = false,
  instantClose = false,
  onClose,
  onCloseStart,
  className = '',
  style,
  children,
}: Props) {
  const [closing, setClosing] = useState(false)
  const [exitStyle, setExitStyle] = useState<CSSProperties>()
  const drag = useRef<{ pointerId: number; startY: number; height: number; offset: number } | null>(null)
  const dragFrame = useRef<number | undefined>(undefined)
  const didDrag = useRef(false) // 끌기가 끝난 직후의 click(손잡이 누르기)은 무시
  const sheetRef = useRef<HTMLElement>(null)
  const dimRef = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<number | undefined>(undefined)

  const stopDrag = () => {
    drag.current = null
    window.cancelAnimationFrame(dragFrame.current ?? 0)
    dragFrame.current = undefined
  }

  const close = () => {
    if (!onClose || closeTimer.current !== undefined) return
    stopDrag()
    if (instantClose || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onCloseStart?.()
      onClose()
      return
    }
    setExitStyle({
      '--sheet-exit-from': sheetRef.current ? getComputedStyle(sheetRef.current).transform : 'none',
      '--dim-exit-from': dimRef.current ? getComputedStyle(dimRef.current).opacity : 1,
      '--sheet-exit-duration': `${CLOSE_MS}ms`,
    } as CSSProperties)
    onCloseStart?.()
    setClosing(true)
    closeTimer.current = window.setTimeout(onClose, CLOSE_MS)
  }

  useEffect(() => () => {
    window.clearTimeout(closeTimer.current)
    window.cancelAnimationFrame(dragFrame.current ?? 0)
  }, [])

  // 안드로이드 뒤로가기 → 이 시트 닫기 (닫을 수 있는 시트만)
  const closeRef = useRef(close)
  useEffect(() => {
    closeRef.current = close
  })
  const closable = Boolean(onClose)
  useEffect(() => {
    if (!closable) return
    return pushBackHandler(() => closeRef.current())
  }, [closable])

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!onClose || closing || drag.current || e.button !== 0) return
    drag.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      height: sheetRef.current?.offsetHeight || 400,
      offset: 0,
    }
    didDrag.current = false
    sheetRef.current?.setAttribute('data-sheet-interaction', 'dragging')
    dimRef.current?.setAttribute('data-sheet-interaction', 'dragging')
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const active = drag.current
    if (!active || active.pointerId !== e.pointerId) return
    active.offset = Math.max(0, e.clientY - active.startY)
    if (active.offset > 4) didDrag.current = true
    if (dragFrame.current !== undefined) return
    dragFrame.current = window.requestAnimationFrame(() => {
      dragFrame.current = undefined
      sheetRef.current?.style.setProperty('--sheet-drag-offset', `${active.offset}px`)
      dimRef.current?.style.setProperty('--dim-drag-opacity', String(Math.max(0, 1 - active.offset / active.height)))
    })
  }
  const finishDrag = (e: PointerEvent<HTMLDivElement>) => {
    const active = drag.current
    if (!active || active.pointerId !== e.pointerId) return
    const offset = e.clientY - active.startY
    if (e.type === 'pointerup' && offset > 4) didDrag.current = true
    if (e.type === 'pointerup' && offset > CLOSE_DISTANCE) {
      close()
      return
    }
    stopDrag()
    sheetRef.current?.setAttribute('data-sheet-interaction', 'settled')
    dimRef.current?.setAttribute('data-sheet-interaction', 'settled')
    sheetRef.current?.style.removeProperty('--sheet-drag-offset')
    dimRef.current?.style.removeProperty('--dim-drag-opacity')
  }

  const settledClass = skipEntrance ? styles.settled : ''
  const cornerClose = showCloseButton && !title && closable
  const closeButton = closable && (title || cornerClose) && (
    <button
      type="button"
      aria-label="닫기"
      className={`${styles.closeButton} ${cornerClose ? styles.cornerCloseButton : ''}`}
      onClick={close}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M6 6l12 12M18 6 6 18" />
      </svg>
    </button>
  )

  return (
    <>
      <div
        ref={dimRef}
        className={`${styles.dim} ${dim === 'strong' ? styles.strong : ''} ${settledClass} ${closing ? styles.dimClosing : ''}`}
        aria-hidden="true"
        style={closing ? exitStyle : undefined}
        onClick={close}
      />
      <section
        ref={sheetRef}
        role={onClose ? 'dialog' : undefined}
        aria-modal={onClose ? true : undefined}
        aria-label={label}
        className={`${styles.sheet} ${title ? styles.v3 : ''} ${settledClass} ${closing ? styles.sheetClosing : ''} ${className}`}
        style={{ height: typeof height === 'number' ? `calc(${height}px + var(--safe-bottom))` : height, ...(closing ? exitStyle : null), ...style }}
      >
        {cornerClose && closeButton}
        {cornerClose && !showHandle && <div className={styles.cornerCloseSpace} aria-hidden="true" />}
        {showHandle && (
          <div
            className={`${styles.dragArea} ${onClose ? styles.draggable : ''} ${cornerClose ? styles.cornerCloseSpace : ''}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={finishDrag}
            onPointerCancel={finishDrag}
            onLostPointerCapture={finishDrag}
          >
            {onClose ? (
              <button
                type="button"
                aria-label="시트 내리기"
                className={styles.handleButton}
                onClick={() => (didDrag.current ? (didDrag.current = false) : close())}
              >
                <span className={styles.handle} aria-hidden="true" />
              </button>
            ) : (
              <span className={styles.handle} aria-hidden="true" />
            )}
          </div>
        )}
        {title && (
          <div className={styles.titleRow}>
            <h2 className={styles.title}>{title}</h2>
            {closeButton}
          </div>
        )}
        {children}
        <div className={styles.safeBottom} aria-hidden="true" />
      </section>
    </>
  )
}
