/**
 * [components/common/BottomSheet.tsx] 바텀시트
 * - 화면 아래에서 올라오는 시트 (음성 챗봇 ½, 텍스트 챗봇 85%, 수면 만족도 40%, 시간 변경/밤토리 선택 팝업)
 * - height: 시트 높이 (px 또는 %). 생략하면 내용 높이만큼
 * - dim: 뒤 배경을 어둡게 하는 정도
 * - onClose: 넘기면 뒤 배경을 눌렀을 때 시트가 닫힘
 * - 부모 요소가 position: relative 여야 함 (.screen 클래스가 이미 relative)
 */
import type { CSSProperties, ReactNode } from 'react'
import styles from './BottomSheet.module.css'

type Props = {
  label: string
  height?: number | string
  dim?: 'normal' | 'strong'
  showHandle?: boolean
  onClose?: () => void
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
  className = '',
  style,
  children,
}: Props) {
  return (
    <>
      <div
        className={`${styles.dim} ${dim === 'strong' ? styles.strong : ''}`}
        aria-hidden="true"
        onClick={onClose}
      />
      <section
        role={onClose ? 'dialog' : undefined}
        aria-modal={onClose ? true : undefined}
        aria-label={label}
        className={`${styles.sheet} ${className}`}
        style={{ height, ...style }}
      >
        {showHandle && <div className={styles.handle} aria-hidden="true" />}
        {children}
      </section>
    </>
  )
}
