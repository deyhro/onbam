/**
 * [pages/auth] 1. 로그인/회원가입 화면
 * - 디자인 시트 "app 1 · 로그인/회원가입" 기준
 * - 카카오 / Google 소셜 로그인 버튼 (처음이면 바로 가입)
 * - Google: features/auth 의 loginWithGoogle 연결됨 (처음이면 설문, 기존 회원이면 메인 홈)
 * - 카카오: features/auth 의 loginWithKakao 연결됨 (처음이면 동의 화면, 기존 회원이면 메인 홈 / 취소하면 문구 없이 그대로)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import { loginWithGoogle, loginWithKakao } from '../../features/auth/api'
import { isKakaoLoginCancelled } from '../../native/kakaoLogin'
import { ApiError } from '../../api/client'
import { applySettingsToDevice, getSettings } from '../../features/settings/api'
import styles from './LoginPage.module.css'

/**
 * 로그인 후 이동할 화면
 * - 새 회원 → 동의 화면
 * - 기존 회원 → 서버 설정(GET /settings)을 기기에 반영하고 메인 홈
 *   (설정이 없으면(404) 가입만 하고 설문을 안 끝낸 회원 → 동의 화면부터 다시)
 */
async function nextRouteAfterLogin(isNewUser: boolean) {
  if (isNewUser) return ROUTES.CONSENT
  try {
    applySettingsToDevice(await getSettings())
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return ROUTES.CONSENT
    // 그 밖의 실패(서버 연결 등)는 기기 저장값으로 계속 진행
  }
  return ROUTES.HOME
}

export default function LoginPage() {
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false) // 로그인 진행 중이면 버튼을 막음
  const [errorMessage, setErrorMessage] = useState('')

  const handleKakao = async () => {
    if (isLoading) return
    setIsLoading(true)
    setErrorMessage('')
    try {
      const auth = await loginWithKakao()
      // 처음 가입이면 동의 후 설문, 기존 회원이면 서버 설정을 받아 메인 홈으로
      navigate(await nextRouteAfterLogin(auth.isNewUser))
    } catch (error) {
      // 사용자가 직접 취소한 경우는 오류가 아니므로 문구를 띄우지 않음
      if (isKakaoLoginCancelled(error)) return
      console.error('카카오 로그인 실패', error)
      setErrorMessage('카카오 로그인에 실패했어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogle = async () => {
    if (isLoading) return
    setIsLoading(true)
    setErrorMessage('')
    try {
      const auth = await loginWithGoogle()
      // 처음 가입이면 동의 후 설문, 기존 회원이면 서버 설정을 받아 메인 홈으로
      navigate(await nextRouteAfterLogin(auth.isNewUser))
    } catch (error) {
      console.error('구글 로그인 실패', error)
      setErrorMessage('구글 로그인에 실패했어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <main className={`screen ${styles.page}`}>
      <section className={styles.brand}>
        <div className={styles.markGroup}>
          <h1 lang="en" className={styles.wordmark}>
            ONBAM
          </h1>
          <div className={styles.divider} aria-hidden="true">
            <span className={styles.line} />
            <span className={styles.dot} />
            <span className={styles.line} />
          </div>
        </div>
        <p className={styles.tagline}>온전히 나를 위한, 따뜻한 밤</p>
      </section>

      <section className={styles.actions}>
        <button type="button" className={`${styles.button} ${styles.kakao}`} onClick={handleKakao} disabled={isLoading}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
            <path
              d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.6 10-8S17.5 3 12 3z"
              fill="currentColor"
            />
          </svg>
          카카오로 시작하기
        </button>
        <button type="button" className={`${styles.button} ${styles.google}`} onClick={handleGoogle} disabled={isLoading}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.090-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
          </svg>
          Google로 시작하기
        </button>
        {errorMessage && (
          <p className={styles.error} role="alert">
            {errorMessage}
          </p>
        )}
        <p className={styles.notice}>
          처음이라면 선택한 계정으로 바로 가입돼요.
          <br />
          다음 화면에서 서비스 이용을 위한 동의를 진행해 주세요.
        </p>
      </section>
    </main>
  )
}
