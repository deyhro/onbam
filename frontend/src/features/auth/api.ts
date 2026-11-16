/**
 * [features/auth/api.ts] 인증(로그인/회원가입) 기능 API
 * - 인증(로그인/회원가입) 관련 서버 요청 함수 모음
 * - 공통 설정(api/client.ts)을 사용해 요청
 */
import { apiRequest } from '../../api/client'
import { getGoogleIdToken } from './googleLogin'
import { saveAccessToken } from './tokenStorage'

/** POST /api/auth/google 응답 (docs/API_SPEC.md 3-1) */
export type AuthResponse = {
  accessToken: string
  isNewUser: boolean // true: 방금 가입 → 설문, false: 기존 회원 → 홈
  userId: number
  nick: string
}

/** 구글 로그인 전체 흐름: 구글 계정 선택 → 서버 검증/가입 → 토큰 저장 */
export async function loginWithGoogle(): Promise<AuthResponse> {
  const idToken = await getGoogleIdToken()
  const auth = await apiRequest<AuthResponse>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  })
  saveAccessToken(auth.accessToken)
  return auth
}
