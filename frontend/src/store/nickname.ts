/**
 * [store/nickname.ts] 사용자 닉네임 (임시 전역 상태)
 * - 설문 닉네임 화면·설정의 닉네임 변경에서 저장하고, 홈·리포트·챗봇 등에서 읽음
 * - 이 기기의 localStorage 에 기억 (저장이 막혀 있으면 기본값 사용)
 * - useNickname(): 닉네임이 바뀌면 그 값을 쓰는 화면이 바로 다시 그려짐
 * - TODO: 상태관리 라이브러리·서버 사용자 정보 연결 후 교체
 */
import { useSyncExternalStore } from 'react'
import { getAccessToken } from '../features/auth/tokenStorage'

const STORAGE_KEY = 'onbam.nickname'
export const DEFAULT_NICKNAME = '몽글이'
const listeners = new Set<() => void>()

function nicknameProfileId(token = getAccessToken()): string | null {
  try {
    const payload = token?.split('.')[1]
    if (!payload) return null
    const { sub } = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof sub === 'string' && /^\d+$/.test(sub) ? sub : null
  } catch {
    return null
  }
}

function nicknameKey() {
  const token = getAccessToken()
  if (!token) return STORAGE_KEY
  const id = nicknameProfileId(token)
  return id ? `${STORAGE_KEY}.${id}` : null
}

function getStoredNickname(): string | null {
  try {
    const key = nicknameKey()
    return key && localStorage.getItem(key)
  } catch {
    return null
  }
}

export function getNickname(): string {
  return getStoredNickname() || DEFAULT_NICKNAME
}

export function setNickname(nickname: string) {
  try {
    const key = nicknameKey()
    if (key) localStorage.setItem(key, nickname)
  } catch {
    // 저장이 막혀 있어도 앱은 그대로 동작
  }
  listeners.forEach((l) => l())
}

export function initializeNickname(nickname: string) {
  try {
    const key = nicknameKey()
    if (key && key !== STORAGE_KEY && !localStorage.getItem(key) && nickname?.trim()) {
      localStorage.setItem(key, nickname.trim())
    }
  } catch {
    // The default name remains available when storage is blocked.
  }
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}

export function useNickname() {
  return useSyncExternalStore(subscribe, getNickname)
}

export function useStoredNickname() {
  return useSyncExternalStore(subscribe, getStoredNickname)
}
