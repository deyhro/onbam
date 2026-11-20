/**
 * [features/auth/tokenStorage.ts] 로그인 토큰 저장소
 * - 서버가 발급한 accessToken 을 앱(WebView)의 localStorage 에 보관
 * - api/client.ts 가 요청마다 여기서 꺼내 헤더에 붙임
 * - 저장이 막혀 있어도(try/catch) 앱이 멈추지 않도록 처리
 * - 로그인 여부(useIsLoggedIn): 기상 알람·취침 알림은 로그인했을 때만 예약 (로그아웃하면 자동 취소)
 * - TODO: 보안 강화가 필요하면 Capacitor Preferences/보안 저장소로 교체
 */
import { useSyncExternalStore } from 'react'

const KEY = 'onbam.accessToken'
const listeners = new Set<() => void>() // 로그인/로그아웃(토큰 저장·삭제)을 알려 줄 대상들

/** 저장된 accessToken 을 꺼냄 (없거나 저장소를 못 쓰면 null) */
export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** 로그인 성공 후 받은 accessToken 을 저장 */
export function saveAccessToken(token: string) {
  try {
    localStorage.setItem(KEY, token)
  } catch {
    // 저장이 막혀 있어도 앱은 그대로 동작 (이 경우 다음 실행 때 다시 로그인 필요)
  }
  listeners.forEach((l) => l()) // 로그인됨 → 알람·취침 알림 다시 예약
}

/**
 * 저장된 토큰에서 회원 번호(userId)를 꺼냄 (API 주소의 {userId} 에 사용)
 * - 서버 JWT 의 subject(sub) 에 회원 번호가 들어 있음 (백엔드 JwtProvider)
 * - 토큰이 없거나 모양이 이상하면 null
 */
export function getUserId(): number | null {
  try {
    const payload = getAccessToken()?.split('.')[1]
    if (!payload) return null
    const { sub } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof sub === 'string' && /^\d+$/.test(sub) ? Number(sub) : null
  } catch {
    return null
  }
}

/** 로그아웃 등에서 저장된 토큰을 지움 */
export function clearAccessToken() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // 무시
  }
  listeners.forEach((l) => l()) // 로그아웃됨 → 알람·취침 알림 취소
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** 로그인(토큰 있음) 여부. 로그인/로그아웃하면 이 값을 쓰는 컴포넌트가 자동으로 다시 그려짐 */
export function useIsLoggedIn() {
  return useSyncExternalStore(subscribe, () => getAccessToken() !== null)
}
