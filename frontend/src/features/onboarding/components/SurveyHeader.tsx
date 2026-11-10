/**
 * [features/onboarding/components/SurveyHeader.tsx] 설문 상단 (진행 단계 + 제목)
 * - "1 / 4" 표시와 4칸 진행바, 제목, 설명
 * - 밤토리 선택 → 취침/기상 시간 → 닉네임 → 사용법, 4단계에서 공통으로 사용
 * - title/desc 의 줄바꿈은 \n 으로 넣으면 됨
 */
import styles from './SurveyHeader.module.css'

type Props = {
  step: number
  total?: number
  title: string
  desc?: string
}

export default function SurveyHeader({ step, total = 4, title, desc }: Props) {
  return (
    <>
      <div className={styles.progress}>
        <span className={styles.step}>
          {step} / {total}
        </span>
        <div className={styles.bars} aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <div key={i} className={`${styles.bar} ${i < step ? styles.done : ''}`} />
          ))}
        </div>
      </div>
      <div className={styles.heading}>
        <h1 className={styles.title}>{title}</h1>
        {desc && <p className={styles.desc}>{desc}</p>}
      </div>
    </>
  )
}
