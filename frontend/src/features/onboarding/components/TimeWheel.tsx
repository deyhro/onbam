/**
 * [features/onboarding/components/TimeWheel.tsx] 시간 선택 휠 (디자인 시트 v3)
 * - 한 줄: 왼쪽 이름표(점 + 취침/기상) + 오른쪽 휠 세 칸(오전/오후 · 시 · 분)
 * - 각 칸을 위아래로 드래그(또는 방향키)해서 맞춤. 위 · 선택 · 아래 세 값만 보임
 * - 시 · 분은 가운데 숫자를 한 번 누르면 숫자 입력칸으로 바뀌어 직접 입력 가능 (Enter 또는 다른 곳을 누르면 적용)
 * - 분은 1분 단위 (0~59)
 * - 설문 '취침/기상 시간' 화면, 홈 '시간 변경' 팝업, 설정 '수면 시간 설정' 팝업에서 함께 사용
 * - WheelColumn: 휠 한 칸만 따로 쓸 수 있게 내보냄 (설정 '수면 사운드'의 사운드 · 자동 종료 휠)
 * - Time 값과 시간 계산 함수는 features/onboarding/sleepTime.ts
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import styles from './TimeWheel.module.css'

import type { Time } from '../sleepTime'

type Field = keyof Time

// 칸마다 보여줄 값. px = 손가락을 이만큼 움직이면 한 칸 넘어감
const FIELDS: Record<Field, { values: string[]; wrap: boolean; px: number; name: string; max?: number }> = {
  ap: { values: ['오전', '오후'], wrap: false, px: 28, name: '오전 오후' },
  h: { values: Array.from({ length: 12 }, (_, i) => `${i + 1}시`), wrap: true, px: 16, name: '시', max: 12 },
  m: { values: Array.from({ length: 60 }, (_, i) => `${String(i).padStart(2, '0')}분`), wrap: true, px: 10, name: '분', max: 59 },
}

/** 목록 순번을 목록 안으로 (wrap 이면 끝에서 처음으로 돌아감) */
function normalize(length: number, wrap: boolean, i: number) {
  return wrap ? ((i % length) + length) % length : Math.max(0, Math.min(length - 1, i))
}

/** i 번째 값 (wrap 이 아니면 목록 밖은 빈칸) */
function valueAt(values: readonly string[], wrap: boolean, i: number) {
  if (!wrap && (i < 0 || i >= values.length)) return ''
  return values[((i % values.length) + values.length) % values.length]
}

type ColumnProps = {
  values: readonly string[]
  index: number
  onChange: (index: number) => void
  label: string // 스크린리더용 이름 (예: '취침 시')
  wrap?: boolean
  px?: number
  // 가운데 값을 눌렀을 때 숫자 입력 (시 · 분). 입력한 숫자 → 순번으로 바꾸는 함수
  typing?: { max: number; toIndex: (n: number) => number; toNumber: (index: number) => number }
}

/** 휠 한 칸: 위 · 선택 · 아래 세 값. 드래그 · 방향키 · (선택) 숫자 입력 */
export function WheelColumn({ values, index, onChange, label, wrap = false, px = 24, typing }: ColumnProps) {
  const drag = useRef<{ y: number; i: number; moved: boolean } | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  const set = (i: number) => {
    const next = normalize(values.length, wrap, i)
    if (next !== index) onChange(next)
  }

  // 숫자 입력을 끝냈을 때: 범위 안의 숫자면 적용, 아니면 원래 값 그대로
  const commit = () => {
    setEditing(false)
    if (!typing) return
    const n = Number(draft)
    if (draft.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= typing.max) set(typing.toIndex(n))
  }

  if (editing && typing) {
    return (
      <div className={styles.col}>
        <span className={styles.side} aria-hidden="true">{valueAt(values, wrap, index - 1)}</span>
        <input
          className={styles.input}
          type="text"
          inputMode="numeric"
          maxLength={2}
          autoFocus
          aria-label={`${label} 직접 입력`}
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, ''))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') { setDraft(''); setEditing(false) }
          }}
        />
        <span className={styles.side} aria-hidden="true">{valueAt(values, wrap, index + 1)}</span>
      </div>
    )
  }

  return (
    <button
      type="button"
      className={styles.col}
      aria-label={`${label} ${valueAt(values, wrap, index)}, 위아래로 조절${typing ? ', 눌러서 직접 입력' : ''}`}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        drag.current = { y: e.clientY, i: index, moved: false }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e: PointerEvent<HTMLButtonElement>) => {
        const d = drag.current
        if (!d) return
        if (Math.abs(d.y - e.clientY) > 4) d.moved = true
        set(d.i + Math.round((d.y - e.clientY) / px))
      }}
      onPointerUp={() => {
        // 움직이지 않고 손을 떼면 = 한 번 누름 → 숫자 입력칸으로
        if (drag.current && !drag.current.moved && typing) {
          setDraft(String(typing.toNumber(index)))
          setEditing(true)
        }
        drag.current = null
      }}
      onPointerCancel={() => (drag.current = null)}
      onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => {
        if (e.key === 'ArrowUp') { e.preventDefault(); set(index + 1) }
        if (e.key === 'ArrowDown') { e.preventDefault(); set(index - 1) }
      }}
    >
      <span className={styles.side} aria-hidden="true">{valueAt(values, wrap, index - 1)}</span>
      <span className={styles.current}>{valueAt(values, wrap, index)}</span>
      <span className={styles.side} aria-hidden="true">{valueAt(values, wrap, index + 1)}</span>
    </button>
  )
}

type Props = {
  label: string
  dotColor: string
  value: Time
  onChange: (t: Time) => void
  className?: string
}

// 시 · 분 숫자 입력 규칙 (시: 1~12 → 순번 0~11, 분: 0~59 → 순번 그대로)
const TYPING: Partial<Record<Field, ColumnProps['typing']>> = {
  h: { max: 12, toIndex: (n) => (n === 0 ? 11 : n - 1), toNumber: (i) => i + 1 },
  m: { max: 59, toIndex: (n) => n, toNumber: (i) => i },
}

export default function TimeWheel({ label, dotColor, value, onChange, className = '' }: Props) {
  return (
    <div className={`${styles.row} ${className}`}>
      <span className={styles.label}>
        <i className={styles.dot} style={{ background: dotColor }} aria-hidden="true" />
        <b>{label}</b>
      </span>
      <div className={styles.area}>
        {/* 선택 칸 표시: 위아래 선과 칸을 같은 옅은 색 */}
        <div className={styles.highlight} aria-hidden="true" />
        <div className={styles.cols}>
          {(['ap', 'h', 'm'] as Field[]).map((f) => (
            <WheelColumn
              key={f}
              values={FIELDS[f].values}
              wrap={FIELDS[f].wrap}
              px={FIELDS[f].px}
              index={value[f]}
              label={`${label} ${FIELDS[f].name}`}
              typing={TYPING[f]}
              onChange={(i) => onChange({ ...value, [f]: i })}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
