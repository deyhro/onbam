/**
 * [features/chat/components/ChatFab.tsx] 떠 있는 채팅 버튼 (메인 홈, 마이페이지)
 * - 하단 탭 대신 화면 위에 떠 있는 동그란 채팅 버튼
 * - 짧게 누르면 onOpen (음성 대화 시트가 올라옴)
 * - 누른 채로 끌면 화면 안에서 위치를 옮길 수 있음 (화면 밖으로는 못 나감)
 * - 처음 위치는 음성 대화 시트의 마이크 버튼 자리 (눌렀을 때 그 자리에서 마이크가 이어지는 느낌)
 * - 옮긴 위치는 이 기기에 기억해서 다른 마이페이지 화면에서도 같은 자리에 보임
 * - className: 화면에 맞게 버튼 색을 바꿀 때 (예: 메인 홈의 어두운 별 하늘 위에서는 달빛 색)
 * - 부모 요소가 position: relative 여야 함 (.screen 클래스가 이미 relative)
 */
import { useRef, useState, type PointerEvent } from 'react'
import { ChatIcon } from '../../../components/common/icons'
import styles from './ChatFab.module.css'

const SIZE = 56
const MARGIN = 12 // 화면 가장자리와의 최소 간격
const DRAG_THRESHOLD = 6 // 이 거리(px) 이상 움직이면 '끌기', 아니면 '누르기'
const STORAGE_KEY = 'onbam.chatFab.position.v2' // 처음 위치가 바뀌어서 예전에 저장한 위치는 쓰지 않음

type Position = { x: number; y: number } // 부모 기준 left/top (px)

function loadPosition(): Position | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved ? (JSON.parse(saved) as Position) : null
  } catch {
    return null
  }
}

function savePosition(p: Position) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p))
  } catch {
    // 저장이 막혀 있어도 버튼은 그대로 동작
  }
}

type Drag = {
  pointerId: number
  startX: number
  startY: number
  originX: number
  originY: number
  maxX: number
  maxY: number
  moved: boolean
}

type Props = {
  onOpen: () => void
  className?: string
}

export default function ChatFab({ onOpen, className = '' }: Props) {
  const [pos, setPos] = useState<Position | null>(loadPosition)
  const [drag, setDrag] = useState<Drag | null>(null)
  const justDragged = useRef(false) // 끌기가 끝난 직후의 click 은 무시

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    const button = e.currentTarget
    const parent = button.offsetParent as HTMLElement | null
    if (!parent) return
    button.setPointerCapture(e.pointerId)
    setDrag({
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: button.offsetLeft,
      originY: button.offsetTop,
      maxX: parent.clientWidth - SIZE - MARGIN,
      maxY: parent.clientHeight - SIZE - MARGIN,
      moved: false,
    })
  }

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || e.pointerId !== drag.pointerId) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    if (!drag.moved) setDrag({ ...drag, moved: true })
    setPos({
      x: Math.min(drag.maxX, Math.max(MARGIN, drag.originX + dx)),
      y: Math.min(drag.maxY, Math.max(MARGIN, drag.originY + dy)),
    })
  }

  const onPointerUp = () => {
    if (!drag) return
    if (drag.moved) {
      justDragged.current = true
      if (pos) savePosition(pos)
    }
    setDrag(null)
  }

  // 탭·마우스 클릭·키보드(Enter/Space)·스크린리더 모두 click 으로 들어옴
  const onClick = () => {
    if (justDragged.current) {
      justDragged.current = false
      return
    }
    onOpen()
  }

  return (
    <button
      type="button"
      aria-label="밤토리와 대화하기 (끌어서 위치 이동)"
      className={`${styles.fab} ${drag?.moved ? styles.dragging : ''} ${className}`}
      style={pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => setDrag(null)}
      onClick={onClick}
    >
      <ChatIcon size={26} />
    </button>
  )
}
