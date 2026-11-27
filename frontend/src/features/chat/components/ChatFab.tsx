/**
 * [features/chat/components/ChatFab.tsx] 떠 있는 채팅 버튼 (메인 홈, 마이페이지)
 * - 하단 탭 대신 화면 위에 떠 있는 동그란 채팅 버튼
 * - 짧게 누르면 onOpen (음성 대화 시트가 올라옴)
 * - 누른 채로 끌면 화면 안에서 위치를 옮길 수 있음 (화면 밖으로는 못 나감)
 * - 처음 위치는 음성 대화 시트의 마이크 버튼 자리 (눌렀을 때 그 자리에서 마이크가 이어지는 느낌)
 * - 옮긴 위치는 이 기기에 기억 → 홈 · 리포트 등 다른 화면으로 가도, 앱을 다시 켜도 같은 자리
 *   (다시 끌어서 옮기기 전까지 그대로)
 *   · 위치는 px 이 아니라 '움직일 수 있는 범위 안의 비율(0~1)'로 저장
 *     → 화면마다 · 기기마다 크기가 달라도 같은 자리, 화면 크기가 바뀌면(회전 · 키보드) 바로 다시 맞춤
 *   · 손을 뗄 때 마지막 위치를 저장 (끌기가 중간에 끊겨도 그때까지 옮긴 자리를 저장)
 * - className: 화면에 맞게 버튼 색을 바꿀 때 (예: 메인 홈의 어두운 별 하늘 위에서는 달빛 색)
 * - 부모 요소가 position: relative 여야 함 (.screen 클래스가 이미 relative)
 */
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ChatIcon } from '../../../components/common/icons'
import styles from './ChatFab.module.css'

const SIZE = 56
const MARGIN = 12 // 화면 가장자리와의 최소 간격
const DRAG_THRESHOLD = 6 // 이 거리(px) 이상 움직이면 '끌기', 아니면 '누르기'
const STORAGE_KEY = 'onbam.chatFab.ratio.v3' // 비율로 저장하도록 바뀌어서 예전 px 위치는 쓰지 않음

type Ratio = { rx: number; ry: number } // 움직일 수 있는 범위 안에서의 가로 · 세로 비율 (0 = 왼쪽/위 끝, 1 = 오른쪽/아래 끝)
type Size = { width: number; height: number } // 부모(화면) 크기

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

function loadRatio(): Ratio | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return null
    const r = JSON.parse(saved) as Ratio
    return Number.isFinite(r.rx) && Number.isFinite(r.ry) ? { rx: clamp01(r.rx), ry: clamp01(r.ry) } : null
  } catch {
    return null
  }
}

function saveRatio(r: Ratio) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(r))
  } catch {
    // 저장이 막혀 있어도 버튼은 그대로 동작
  }
}

/** 부모 크기에서 버튼이 움직일 수 있는 범위 (왼쪽/위 최소 MARGIN, 오른쪽/아래 최대) */
function range(size: Size) {
  return { minX: MARGIN, minY: MARGIN, maxX: Math.max(MARGIN, size.width - SIZE - MARGIN), maxY: Math.max(MARGIN, size.height - SIZE - MARGIN) }
}

/** 비율 → 부모 기준 left/top (px) */
function toPosition(r: Ratio, size: Size) {
  const { minX, minY, maxX, maxY } = range(size)
  return { x: minX + (maxX - minX) * r.rx, y: minY + (maxY - minY) * r.ry }
}

/** 부모 기준 left/top (px) → 비율 */
function toRatio(x: number, y: number, size: Size): Ratio {
  const { minX, minY, maxX, maxY } = range(size)
  return { rx: maxX > minX ? clamp01((x - minX) / (maxX - minX)) : 0, ry: maxY > minY ? clamp01((y - minY) / (maxY - minY)) : 0 }
}

type Drag = {
  pointerId: number
  startX: number
  startY: number
  originX: number
  originY: number
  moved: boolean
}

type Props = {
  onOpen: () => void
  className?: string
}

export default function ChatFab({ onOpen, className = '' }: Props) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [ratio, setRatio] = useState<Ratio | null>(loadRatio)
  const [size, setSize] = useState<Size | null>(null) // 부모 크기 (재기 전에는 null → CSS 처음 위치)
  const [drag, setDrag] = useState<Drag | null>(null)
  const latest = useRef<Ratio | null>(ratio) // 손을 뗄 때 저장할 마지막 위치 (화면 갱신을 기다리지 않음)
  const justDragged = useRef(false) // 끌기가 끝난 직후의 click 은 무시

  // 부모(화면) 크기를 실시간으로 잼 → 회전 · 키보드 · 창 크기 변화에도 같은 비율 자리로
  // useLayoutEffect: 화면이 그려지기 전에 재서, 다른 화면으로 넘어갈 때 버튼이 잠깐 가운데에 보였다가 옮겨지지 않게
  useLayoutEffect(() => {
    const parent = buttonRef.current?.offsetParent as HTMLElement | null
    if (!parent) return
    const update = () => setSize({ width: parent.clientWidth, height: parent.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(parent)
    return () => observer.disconnect()
  }, [])

  const pos = ratio && size ? toPosition(ratio, size) : null

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    const button = e.currentTarget
    button.setPointerCapture(e.pointerId)
    setDrag({ pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, originX: button.offsetLeft, originY: button.offsetTop, moved: false })
  }

  const onPointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!drag || e.pointerId !== drag.pointerId || !size) return
    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
    if (!drag.moved) setDrag({ ...drag, moved: true })
    const next = toRatio(drag.originX + dx, drag.originY + dy, size)
    latest.current = next
    setRatio(next)
  }

  // 손을 떼거나 끌기가 끊기면: 옮긴 자리를 저장
  const finishDrag = () => {
    if (!drag) return
    if (drag.moved) {
      justDragged.current = true
      if (latest.current) saveRatio(latest.current)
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
      ref={buttonRef}
      type="button"
      aria-label="밤토리와 대화하기 (끌어서 위치 이동)"
      className={`${styles.fab} ${drag?.moved ? styles.dragging : ''} ${className}`}
      style={pos ? { left: pos.x, top: pos.y, right: 'auto', bottom: 'auto' } : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onClick={onClick}
    >
      <ChatIcon size={26} />
    </button>
  )
}
