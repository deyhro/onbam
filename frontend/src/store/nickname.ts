/**
 * [store/nickname.ts] 사용자 닉네임 (임시 전역 상태)
 * - 설문 닉네임 화면·설정의 닉네임 변경에서 저장하고, 홈·리포트·챗봇 등에서 읽음
 * - 이 기기의 localStorage 에 기억 (저장이 막혀 있으면 기본값 사용)
 * - useNickname(): 닉네임이 바뀌면 그 값을 쓰는 화면이 바로 다시 그려짐
 * - TODO: 상태관리 라이브러리·서버 사용자 정보 연결 후 교체
 */
import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'onbam.nickname'
const DEFAULT_NICKNAME = '몽글이'
const listeners = new Set<() => void>()

export function getNickname(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_NICKNAME
  } catch {
    return DEFAULT_NICKNAME
  }
}

export function setNickname(nickname: string) {
  try {
    localStorage.setItem(STORAGE_KEY, nickname)
  } catch {
    // 저장이 막혀 있어도 앱은 그대로 동작
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useNickname() {
  return useSyncExternalStore(subscribe, getNickname)
}
