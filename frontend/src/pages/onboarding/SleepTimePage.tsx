/**
 * [pages/onboarding] 3. 설문 2/4 – 취침/기상 시간 선택 화면
 * - 디자인 시트 "app 3 · 설문 – 취침/기상 시간" 기준
 * - 오전/오후, 시, 분을 각각 위아래로 드래그(또는 방향키)해서 맞춤
 * - 두 시간 차이로 '예상 수면 시간'을 자동 계산
 */
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import PrimaryButton from '../../components/common/PrimaryButton'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import styles from './Onboarding.module.css'

type Field = 'ap' | 'h' | 'm'
type Time = Record<Field, number> // 각 값은 목록의 index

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

/** 자정부터 몇 분인지 */
function toMinutes(t: Time) {
  return t.ap * 720 + ((t.h + 1) % 12) * 60 + t.m * 5
}

function formatDuration(bed: Time, wake: Time) {
  const d = (((toMinutes(wake) - toMinutes(bed)) % 1440) + 1440) % 1440
  return `${Math.floor(d / 60)}시간${d % 60 ? ` ${d % 60}분` : ''}`
}

type WheelProps = {
  label: string
  dotColor: string
  value: Time
  onChange: (t: Time) => void
}

function TimeWheel({ label, dotColor, value, onChange }: WheelProps) {
  const drag = useRef<{ f: Field; y: number; i: number } | null>(null)

  const set = (f: Field, i: number) => {
    const next = normalize(f, i)
    if (next !== value[f]) onChange({ ...value, [f]: next })
  }

  return (
    <div className={`${styles.card} ${styles.wheelCard}`}>
      <div className={styles.wheelLabel}>
        {label}
        <span className={styles.wheelDot} style={{ background: dotColor }} />
      </div>
      <div className={styles.wheelArea}>
        <div className={styles.wheelHighlight} aria-hidden="true" />
        <div className={styles.wheelCols}>
          {(['ap', 'h', 'm'] as Field[]).map((f) => {
            const i = value[f]
            return (
              <button
                key={f}
                type="button"
                className={styles.wheelCol}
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
                <span className={styles.wheelSide} aria-hidden="true">
                  {valueAt(f, i - 1)}
                </span>
                <span className={styles.wheelCurrent}>{valueAt(f, i)}</span>
                <span className={styles.wheelSide} aria-hidden="true">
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

export default function SleepTimePage() {
  // 기본값: 취침 오후 11:30, 기상 오전 7:00 (디자인 시트와 동일)
  const [bed, setBed] = useState<Time>({ ap: 1, h: 10, m: 6 })
  const [wake, setWake] = useState<Time>({ ap: 0, h: 6, m: 0 })

  return (
    <main className={`screen ${styles.page}`}>
      <SurveyHeader step={2} title={'언제 잠들고\n언제 일어나나요?'} desc="오전·오후, 시, 분을 각각 위아래로 드래그해 맞춰주세요." />

      <div className={styles.wheels}>
        <TimeWheel label="취침" dotColor="var(--color-accent)" value={bed} onChange={setBed} />
        <TimeWheel label="기상" dotColor="var(--color-line)" value={wake} onChange={setWake} />
      </div>

      <div className={styles.summary}>
        <span>예상 수면 시간</span>
        <strong>{formatDuration(bed, wake)}</strong>
      </div>

      <PrimaryButton className={styles.bottom}>다음</PrimaryButton>
    </main>
  )
}
