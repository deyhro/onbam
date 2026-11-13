/**
 * [pages/splash] 스플래시 화면
 * - 앱 실행 시 처음 보이는 화면
 * - 하늘이 밤 → 새벽 → 아침으로 천천히 밝아지고, 가운데 ONBAM 글자가 번지듯(스머지) 또렷해지며 나타남
 *   · 하늘 3겹(밤/새벽/아침 그라데이션)을 겹쳐 두고 위 겹의 불투명도를 차례로 올려 색이 바뀌는 것처럼 보이게 함
 *   · 별은 하늘이 밝아질수록 사라지고, 아래에서 해가 떠오름
 *   · 색상은 tokens.css 의 --splash-... 변수
 * - 애니메이션이 끝나면(약 2.6초) 로그인 화면으로 이동 (뒤로가기로 돌아오지 않도록 replace)
 *   TODO: features/auth 연결 후 로그인 여부에 따라 로그인 / 메인 홈으로 나눠서 이동
 * - 움직임 줄이기 설정이면 애니메이션 없이 아침 하늘 + 글자를 바로 보여줌
 */
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import styles from './Splash.module.css'

const SPLASH_DURATION_MS = 2600

/** 항상 같은 위치에 찍히는 별 (화면 위쪽 70% 안) */
const STARS = Array.from({ length: 46 }, (_, i) => {
  const a = Math.sin(i * 12.9898) * 43758.5453
  const b = Math.sin(i * 78.233) * 12345.6789
  const fx = a - Math.floor(a)
  const fy = b - Math.floor(b)
  return { x: fx * 100, y: fy * 70, big: i % 9 === 4 }
})

export default function SplashPage() {
  const navigate = useNavigate()

  useEffect(() => {
    const timer = window.setTimeout(() => navigate(ROUTES.LOGIN, { replace: true }), SPLASH_DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [navigate])

  return (
    <main className={`screen ${styles.page}`} aria-label="ONBAM 시작 화면">
      <div className={`${styles.sky} ${styles.night}`} aria-hidden="true" />
      <div className={`${styles.sky} ${styles.dawn}`} aria-hidden="true" />
      <div className={`${styles.sky} ${styles.morning}`} aria-hidden="true" />

      <div className={styles.stars} aria-hidden="true">
        {STARS.map((s, i) => (
          <span
            key={i}
            className={s.big ? `${styles.star} ${styles.bigStar}` : styles.star}
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
          />
        ))}
      </div>

      <div className={styles.sun} aria-hidden="true" />

      <div className={styles.brand}>
        <h1 lang="en" className={styles.wordmark}>
          ONBAM
        </h1>
        <p className={styles.tagline}>온전히 나를 위한, 따뜻한 밤</p>
      </div>
    </main>
  )
}
