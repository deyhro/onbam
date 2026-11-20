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
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { pushBackHandler } from '../../native'
import styles from './BottomSheet.module.css'

const CLOSE_DISTANCE = 90 // 이 거리(px) 이상 끌어내리면 닫힘
const CLOSE_MS = 260 // 닫힘 애니메이션 시간

type Props = {
  label: string
  height?: number | string
  dim?: 'normal' | 'strong'
  showHandle?: boolean
  onClose?: () => void
  onCloseStart?: () => void
  className?: string
  style?: CSSProperties
  children: ReactNode
}

export default function BottomSheet({
  label,
  height,
  dim = 'normal',
  showHandle = true,
  onClose,
  onCloseStart,
  className = '',
  style,
  children,
}: Props) {
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [closing, setClosing] = useState(false)
  const [touched, setTouched] = useState(false) // 한 번이라도 끌었거나 닫히는 중이면 true
  const [sheetHeight, setSheetHeight] = useState(400)
  const startY = useRef(0)
  const didDrag = useRef(false) // 끌기가 끝난 직후의 click(손잡이 누르기)은 무시
  const sheetRef = useRef<HTMLElement>(null)

  const close = () => {
    if (!onClose || closing) return
    onCloseStart?.()
    setSheetHeight(sheetRef.current?.offsetHeight ?? 400)
    setTouched(true)
    setClosing(true)
    window.setTimeout(onClose, CLOSE_MS)
  }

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
    if (!onClose) return
    startY.current = e.clientY
    didDrag.current = false
    setSheetHeight(sheetRef.current?.offsetHeight ?? 400)
    setTouched(true)
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return
    const dy = Math.max(0, e.clientY - startY.current)
    if (dy > 4) didDrag.current = true
    setDragY(dy)
  }
  const onUp = () => {
    if (!dragging) return
    setDragging(false)
    if (dragY > CLOSE_DISTANCE) close()
    else setDragY(0)
  }

  const offset = closing ? sheetHeight + 20 : dragY
  const moved = touched
  const transition = dragging ? 'none' : `transform ${CLOSE_MS}ms ease, opacity ${CLOSE_MS}ms ease`

  return (
    <>
      <div
        className={`${styles.dim} ${dim === 'strong' ? styles.strong : ''}`}
        aria-hidden="true"
        style={moved ? { opacity: closing ? 0 : Math.max(0, 1 - offset / sheetHeight), transition } : undefined}
        onClick={close}
      />
      <section
        ref={sheetRef}
        role={onClose ? 'dialog' : undefined}
        aria-modal={onClose ? true : undefined}
        aria-label={label}
        className={`${styles.sheet} ${moved ? styles.settled : ''} ${className}`}
        style={{ height: typeof height === 'number' ? `calc(${height}px + var(--safe-bottom))` : height, ...(moved ? { transform: `translateY(${offset}px)`, transition } : null), ...style }}
      >
        {showHandle && (
          <div
            className={`${styles.dragArea} ${onClose ? styles.draggable : ''}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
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
        {children}
        <div className={styles.safeBottom} aria-hidden="true" />
      </section>
    </>
  )
}
