/**
 * [features/onboarding/components/BamtoriPicker.tsx] 밤토리 4종 선택 카드
 * - 2x2 카드로 밤토리를 보여주고 하나를 선택
 * - 설문 '밤토리 선택' 화면과 설정 '내 밤토리' 팝업에서 함께 사용
 */
import { BAMTORIS, type BamtoriId } from '../../../constants/bamtori'
import styles from './BamtoriPicker.module.css'

type Props = {
  value: BamtoriId
  onChange: (id: BamtoriId) => void
  className?: string
}

export default function BamtoriPicker({ value, onChange, className = '' }: Props) {
  return (
    <div className={`${styles.grid} ${className}`}>
      {BAMTORIS.map((b) => (
        <button
          key={b.id}
          type="button"
          aria-pressed={value === b.id}
          className={`${styles.tory} ${value === b.id ? styles.picked : ''}`}
          onClick={() => onChange(b.id)}
        >
          <div className={styles.image}>
            <img src={b.image} alt="" />
          </div>
          <span className={styles.name}>{b.name}</span>
          <span className={styles.wish}>{b.wish}</span>
          <span className={styles.style}>{b.style}</span>
        </button>
      ))}
    </div>
  )
}
