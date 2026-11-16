/**
 * [features/auth/tokenStorage.ts] 로그인 토큰 저장소
 * - 서버가 발급한 accessToken 을 앱(WebView) 저장소에 보관
 * - api/client.ts 가 요청마다 여기서 꺼내 헤더에 붙임
 * - TODO: 보안 강화가 필요하면 Capacitor Preferences/보안 저장소로 교체
 */
const KEY = 'onbam.accessToken'

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export function saveAccessToken(token: string) {
  localStorage.setItem(KEY, token)
}

export function clearAccessToken() {
  localStorage.removeItem(KEY)
}
