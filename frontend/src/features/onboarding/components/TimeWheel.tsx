/**
 * [features/onboarding/components/TimeWheel.tsx] 시간 선택 휠
 * - 오전/오후, 시, 분을 각각 위아래로 드래그(또는 방향키)해서 맞추는 휠
 * - 설문 '취침/기상 시간' 화면과 메인 홈 '시간 변경' 팝업에서 함께 사용
 * - Time 값과 시간 계산 함수는 features/onboarding/sleepTime.ts
 */
import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import styles from './TimeWheel.module.css'

import type { Time } from '../sleepTime'

type Field = keyof Time

const FIELDS: Record<Field, { values: string[]; wrap: boolean; px: number; name: string }> = {
  ap: { values: ['오전', '오후'], wrap: false, px: 28, name: '오전 오후' },
  h: { values: Array.from({ length: 12 }, (_, i) => `${i + 1}시`), wrap: true, px: 14, name: '시' },
  m: { values: Array.from({ length: 12 }, (_, i) => `${String(i * 5).padStart(2, '0')}분`), wrap: true, px: 14, name: '분' },
}

function normalize(f: Field, i: number) {
  const n = FIELDS[f].values.length
  return FIELDS[f].wrap ? ((i % n) + n) % n : Math.max(0, Math.min(n - 1, i))
}

function valueAt(f: Field, i: number) {
  const { values, wrap } = FIELDS[f]
  if (!wrap && (i < 0 || i >= values.length)) return ''
  return values[((i % values.length) + values.length) % values.length]
}

type Props = {
  label: string
  dotColor: string
  value: Time
  onChange: (t: Time) => void
  className?: string
}

export default function TimeWheel({ label, dotColor, value, onChange, className = '' }: Props) {
  const drag = useRef<{ f: Field; y: number; i: number } | null>(null)

  const set = (f: Field, i: number) => {
    const next = normalize(f, i)
    if (next !== value[f]) onChange({ ...value, [f]: next })
  }

  return (
    <div className={`${styles.card} ${className}`}>
      <div className={styles.label}>
        {label}
        <span className={styles.dot} style={{ background: dotColor }} />
      </div>
      <div className={styles.area}>
        <div className={styles.highlight} aria-hidden="true" />
        <div className={styles.cols}>
          {(['ap', 'h', 'm'] as Field[]).map((f) => {
            const i = value[f]
            return (
              <button
                key={f}
                type="button"
                className={styles.col}
                aria-label={`${label} ${FIELDS[f].name} ${valueAt(f, i)}, 위아래로 조절`}
                onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
                  drag.current = { f, y: e.clientY, i }
                  e.currentTarget.setPointerCapture(e.pointerId)
                }}
                onPointerMove={(e: PointerEvent<HTMLButtonElement>) => {
                  const d = drag.current
                  if (!d || d.f !== f) return
                  set(f, d.i + Math.round((d.y - e.clientY) / FIELDS[f].px))
                }}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
                onKeyDown={(e: KeyboardEvent<HTMLButtonElement>) => {
                  if (e.key === 'ArrowUp') {
                    e.preventDefault()
                    set(f, i + 1)
                  }
                  if (e.key === 'ArrowDown') {
                    e.preventDefault()
                    set(f, i - 1)
                  }
                }}
              >
                <span className={styles.side} aria-hidden="true">
                  {valueAt(f, i - 1)}
                </span>
                <span className={styles.current}>{valueAt(f, i)}</span>
                <span className={styles.side} aria-hidden="true">
                  {valueAt(f, i + 1)}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
