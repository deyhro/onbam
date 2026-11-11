/**
 * [pages/morning] 12. 아침 활동 추천 화면
 * - 디자인 시트 "app 10 · 아침 활동 추천" 기준
 * - 호흡(3분) / 명상(5분) / 스트레칭(7분) 중 하나를 골라 아침을 시작
 * - 카드 배경 사진은 src/assets/morning/ (디자인 시트의 사진)
 * - '호흡으로 시작하기' / '오늘은 건너뛸게요' → 메인 홈 (TODO: 활동 화면 생기면 연결)
 */
import { useNavigate } from 'react-router-dom'
import PrimaryButton from '../../components/common/PrimaryButton'
import breathing from '../../assets/morning/breathing.jpg'
import meditation from '../../assets/morning/meditation.jpg'
import stretching from '../../assets/morning/stretching.jpg'
import { ROUTES } from '../../constants/routes'
import styles from './Morning.module.css'

const ACTIVITIES = [
  { title: '호흡', minutes: 3, desc: '숨을 고르며 몸을 깨워요', image: breathing, position: '50% 28%' },
  { title: '명상', minutes: 5, desc: '오늘의 마음을 가만히 살펴봐요', image: meditation, position: '50% 55%' },
  { title: '스트레칭', minutes: 7, desc: '굳은 목과 어깨를 풀어줘요', image: stretching, position: '60% 50%' },
]

export default function MorningActivityPage() {
  const navigate = useNavigate()
  return (
    <main className={`screen ${styles.page}`}>
      <div className={styles.heading}>
        <span className={styles.greeting}>좋은 아침이에요</span>
        <h1 className={styles.title}>
          오늘 아침,
          <br />
          가볍게 시작해 볼까요?
        </h1>
        <p className={styles.desc}>하고 싶은 활동 하나를 골라 몸과 마음을 깨워요.</p>
      </div>

      <div className={styles.cards}>
        {ACTIVITIES.map((a) => (
          <button key={a.title} type="button" className={styles.card}>
            <img src={a.image} alt="" className={styles.photo} style={{ objectPosition: a.position }} />
            <div className={styles.shade} aria-hidden="true" />
            <div className={styles.cardBody}>
              <div className={styles.cardTitle}>
                <span>{a.title}</span>
                <span className={styles.minutes}>{a.minutes}분</span>
              </div>
              <span className={styles.cardDesc}>{a.desc}</span>
            </div>
          </button>
        ))}
      </div>

      <div className={styles.bottom}>
        <PrimaryButton onClick={() => navigate(ROUTES.HOME)}>호흡으로 시작하기</PrimaryButton>
        <PrimaryButton variant="ghost" onClick={() => navigate(ROUTES.HOME)}>
          오늘은 건너뛸게요
        </PrimaryButton>
      </div>
    </main>
  )
}
