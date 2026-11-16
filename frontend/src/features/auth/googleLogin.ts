/**
 * [features/auth/googleLogin.ts] 구글 로그인(기기에서 구글 계정 선택 → ID 토큰 받기)
 * - 플러그인: @capgo/capacitor-social-login
 * - 웹 클라이언트 ID 는 코드에 쓰지 않고 frontend/.env.local 의 VITE_GOOGLE_WEB_CLIENT_ID 에서 읽음
 *   (백엔드의 google.client-id 와 같은 값이어야 서버 검증을 통과함)
 * - 안드로이드 클라이언트 ID 는 코드에 넣지 않고 구글 콘솔에 패키지명 + SHA-1 로 등록만 해 둠
 * - 받은 ID 토큰은 features/auth/api.ts 의 loginWithGoogle 이 서버에 보내 검증
 */
import { SocialLogin } from '@capgo/capacitor-social-login'

// 플러그인 초기화는 앱 실행 중 한 번만 하면 되므로 기억해 둠
let isInitialized = false

async function ensureInitialized() {
  if (isInitialized) return
  const webClientId = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID as string | undefined
  if (!webClientId) {
    throw new Error('VITE_GOOGLE_WEB_CLIENT_ID 가 설정되지 않았어요. (frontend/.env.local)')
  }
  await SocialLogin.initialize({
    google: {
      webClientId,
      // ID 토큰만 필요하므로 추가 권한 요청 단계를 생략
      skipAuthOnlyAuthorizationAfterSignIn: true,
    },
  })
  isInitialized = true
}

/** 구글 계정을 선택하게 하고 ID 토큰을 돌려줌. 사용자가 취소하면 에러가 던져짐 */
export async function getGoogleIdToken(): Promise<string> {
  await ensureInitialized()
  const { result } = await SocialLogin.login({ provider: 'google', options: {} })
  if (!('idToken' in result) || !result.idToken) {
    throw new Error('구글 로그인 정보를 받지 못했어요.')
  }
  return result.idToken
}
