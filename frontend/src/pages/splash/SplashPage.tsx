/**
 * [pages/splash] 스플래시 화면
 * - 앱 실행 시 처음 보이는 화면
 * - 하늘이 밤 → 새벽 → 아침으로 천천히 밝아지고, 가운데 ONBAM 글자가 번지듯(스머지) 또렷해지며 나타남
 *   · 하늘 3겹(밤/새벽/아침 그라데이션)을 겹쳐 두고 위 겹의 불투명도를 차례로 올려 색이 바뀌는 것처럼 보이게 함
 *   · 별은 하늘이 밝아질수록 사라지고, 아래에서 해가 떠오름
 *   · 색상은 tokens.css 의 --splash-... 변수
 * - 애니메이션이 끝나면(약 2.6초) 다음 화면으로 이동 (뒤로가기로 돌아오지 않도록 replace)
 *   · 저장된 토큰 없음 → 로그인
 *   · 토큰 있음 → 서버 설정 조회(GET /api/users/{userId}/settings, 애니메이션과 동시에 시작)
 *     성공 → 서버 설정을 기기에 반영하고 메인 홈 / 404(설정 없음 = 가입 후 설문 미완료) → 동의 화면
 *     401·403(토큰 만료·잘못됨) → 토큰 지우고 로그인 / 서버 연결 실패 → 기기 저장값으로 메인 홈
 * - 움직임 줄이기 설정이면 애니메이션 없이 아침 하늘 + 글자를 바로 보여줌
 */
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { ROUTES } from '../../constants/routes'
import { clearAccessToken, getAccessToken } from '../../features/auth/tokenStorage'
import { preloadVoiceRecognition } from '../../features/chat/preloadVoiceRecognition'
import { applySettingsToDevice, getSettings } from '../../features/settings/api'
import styles from './Splash.module.css'

const SPLASH_DURATION_MS = 2600

/** 자동 로그인: 저장된 토큰이 아직 쓸 수 있는지 서버에 물어보고 다음 화면을 정함 */
async function decideNextRoute(): Promise<string> {
  if (!getAccessToken()) return ROUTES.LOGIN
  try {
    applySettingsToDevice(await getSettings())
    return ROUTES.HOME
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 404) return ROUTES.CONSENT // 가입은 했지만 설문(설정 생성)을 안 끝냄
      clearAccessToken() // 401·403 등: 토큰을 더는 쓸 수 없음
      return ROUTES.LOGIN
    }
    return ROUTES.HOME // 서버 연결 실패(오프라인 등): 토큰은 그대로 두고 기기 저장값으로 시작
  }
}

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
    let cancelled = false
    void preloadVoiceRecognition().catch(() => {
      // 음성 채팅을 열 때 다시 시도한다.
    })
    // 애니메이션 시간과 서버 확인을 동시에 진행하고, 둘 다 끝나면 이동
    const wait = new Promise((resolve) => window.setTimeout(resolve, SPLASH_DURATION_MS))
    Promise.all([decideNextRoute(), wait]).then(([next]) => {
      if (!cancelled) navigate(next, { replace: true })
    })
    return () => {
      cancelled = true
    }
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
