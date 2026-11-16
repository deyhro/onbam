/**
 * [api/client.ts] 서버 통신 공통 설정
 * - API 기본 주소(VITE_API_URL), 공통 헤더, 토큰 첨부
 * - 에러 처리 등 모든 요청에 공통으로 적용되는 로직
 * - 기능별 요청 함수는 features/(기능명)/api.ts 에 작성
 */
import { getAccessToken } from '../features/auth/tokenStorage'

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8081'

/** 서버가 에러 상태(4xx/5xx)로 응답했을 때 던지는 에러 */
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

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
