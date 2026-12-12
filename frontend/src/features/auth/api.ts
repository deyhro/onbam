/**
 * [features/auth/api.ts] 인증(로그인/회원가입) 기능 API
 * - 인증(로그인/회원가입) 관련 서버 요청 함수 모음
 * - 공통 설정(api/client.ts)을 사용해 요청
 */
import { apiRequest, trySync } from '../../api/client'
import { KakaoLogin } from '../../native/kakaoLogin'
import { applyServerNickname } from '../../store/nickname'
import { getGoogleIdToken } from './googleLogin'
import { clearAccessToken, getUserId, saveAccessToken } from './tokenStorage'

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
  applyServerNickname(auth.userId, auth.nick)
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
  // 4) 서버 닉네임을 이 계정의 닉네임으로 기억 (구글 로그인과 똑같이 처리)
  applyServerNickname(auth.userId, auth.nick)
  return auth
}

/** 로그아웃: 기기에 저장된 토큰만 지움 (서버 로그아웃 API 는 명세상 선택 사항이라 호출하지 않음) */
export function logout() {
  clearAccessToken()
}

/**
 * 회원탈퇴: DELETE /api/users/{userId}
 * - 명세(PDF)에 없던 API → 프론트에서 이 주소로 요청. 백엔드 구현 필요
 * - 성공하면 기기 토큰과 채팅 버튼 위치를 지움. 실패하면 에러를 그대로 던져서 화면이 '실패'를 보여주게 함
 */
export async function withdrawAccount(): Promise<void> {
  const userId = getUserId()
  if (userId == null) throw new Error('로그인 정보가 없어요.')
  await apiRequest<void>(`/api/users/${userId}`, { method: 'DELETE' })
  clearAccessToken()
  // 채팅 버튼을 옮겨 둔 위치도 지움 → 다시 가입하면 처음 자리(가운데)에서 시작
  // (키 이름은 features/chat/components/ChatFab.tsx 의 STORAGE_KEY 와 같아야 함. 로그아웃 때는 지우지 않음)
  try {
    localStorage.removeItem('onbam.chatFab.ratio.v3')
  } catch {
    // 저장소가 막혀 있어도 탈퇴는 이미 끝났으므로 그대로 진행
  }
}

/** POST /api/users/{userId}/consents 요청 본문 (동의 화면의 항목 id: terms, privacy, sensitive, news) */
export type ConsentRequest = {
  termsAgreed: boolean // 서비스 이용약관 (필수)
  privacyAgreed: boolean // 개인정보 수집·이용 (필수) → users.privacy_agree_yn
  sensitiveAgreed: boolean // 민감정보 처리 (필수) - 지금 서버는 받기만 하고 저장 안 함 (저장 칸이 생기면 백엔드에서 사용)
  newsAgreed: boolean // 이벤트·혜택 안내 수신 (선택)
}

/** 약관 동의 저장: POST /api/users/{userId}/consents (서버에 아직 없으면 조용히 넘어감) */
export function saveConsents(body: ConsentRequest) {
  const userId = getUserId()
  if (userId == null) return Promise.resolve(null)
  return trySync(() => apiRequest<void>(`/api/users/${userId}/consents`, { method: 'POST', body: JSON.stringify(body) }))
}
