/**
 * [features/auth/api.ts] 인증(로그인/회원가입) 기능 API
 * - 인증(로그인/회원가입) 관련 서버 요청 함수 모음
 * - 공통 설정(api/client.ts)을 사용해 요청
 */
import { apiRequest } from '../../api/client'
import { KakaoLogin } from '../../native/kakaoLogin'
import { initializeNickname } from '../../store/nickname'
import { getGoogleIdToken } from './googleLogin'
import { saveAccessToken } from './tokenStorage'

/** POST /api/auth/google, POST /api/auth/kakao 공통 응답 (docs/API_SPEC.md 3-1) */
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
  initializeNickname(auth.nick)
  return auth
}

/** 카카오 로그인 전체 흐름: 카카오 로그인(토큰 받기) → 서버 검증/가입 → 토큰 저장 */
export async function loginWithKakao(): Promise<AuthResponse> {
  // 1) 안드로이드 카카오 SDK 로 로그인하고 카카오 액세스 토큰 받기
  const { accessToken } = await KakaoLogin.login()
  // 2) 우리 서버에 보내 카카오 토큰 확인 + 회원 조회(없으면 가입) → 우리 JWT 받기
  const auth = await apiRequest<AuthResponse>('/api/auth/kakao', {
    method: 'POST',
    body: JSON.stringify({ accessToken }),
  })
  // 3) 우리 JWT 저장 (구글 로그인과 같은 저장소)
  saveAccessToken(auth.accessToken)
  return auth
}
