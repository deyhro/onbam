/**
 * [components/common/Toggle.tsx] 토글 스위치
 * - 설정 화면의 ON/OFF 스위치
 * - 터치 영역은 44x44 (손가락으로 누르기 쉬운 크기)
 */
import styles from './Toggle.module.css'

type Props = {
  label: string
  checked: boolean
  onChange: (next: boolean) => void
}

export default function Toggle({ label, checked, onChange }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      className={`${styles.hit} ${checked ? styles.on : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className={styles.track}>
        <span className={styles.knob} />
      </span>
    </button>
  )
}
