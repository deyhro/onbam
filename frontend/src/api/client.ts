/**
 * [api/client.ts] 서버 통신 공통 설정
 * - API 기본 주소(VITE_API_URL), 공통 헤더, 토큰 첨부
 * - 에러 처리 등 모든 요청에 공통으로 적용되는 로직
 * - 기능별 요청 함수는 features/(기능명)/api.ts 에 작성
 */
import { getAccessToken } from '../features/auth/tokenStorage'

// 서버 기본 주소: frontend/.env.local 의 VITE_API_URL (없으면 로컬 개발 서버)
const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8081'

/** 서버가 에러 상태(4xx/5xx)로 응답했을 때 던지는 에러 (status 로 어떤 에러인지 구분) */
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** 서버에 요청을 보내고 JSON 응답을 돌려줌. 저장된 토큰이 있으면 Authorization 헤더에 자동으로 붙임 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const token = getAccessToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${BASE_URL}${path}`, { ...init, headers })
  if (!response.ok) {
    throw new ApiError(response.status, `요청에 실패했어요 (${response.status})`)
  }
  // 204(본문 없음)처럼 응답 내용이 비어 있으면 JSON 으로 읽지 않고 undefined 를 돌려줌 (삭제·완료 표시 등)
  const text = await response.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/**
 * 서버 저장을 '시도만' 할 때 사용 (화면은 기기 저장값으로 이미 바뀐 상태)
 * - 서버가 꺼져 있거나 아직 만들지 않은 API(404)여도 앱이 멈추지 않도록 에러를 삼키고 null 을 돌려줌
 * - 로그인하지 않은 상태(토큰 없음)면 요청을 보내지 않음
 */
export async function trySync<T>(request: () => Promise<T>): Promise<T | null> {
  if (!getAccessToken()) return null
  try {
    return await request()
  } catch (error) {
    console.warn('[api] 서버 저장 실패 (기기에는 저장됨):', error)
    return null
  }
}
