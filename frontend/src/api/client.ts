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
  return (await response.json()) as T
}
