/**
 * [store/tutorial.ts] 홈 튜토리얼을 봤는지 (이 기기에 계정별로 기억)
 * - '건너뛰기' 또는 '시작하기'를 누르면 봤음으로 저장 → 다음부터 홈에서 다시 뜨지 않음
 * - 이 기기의 localStorage 에 기억 (없으면 아직 안 봄). 앱을 다시 깔거나 다른 기기에서는 한 번 더 뜸
 * - 계정별로 따로 저장 (onbam.tutorial.home.{회원번호}, store/nickname 과 같은 방식)
 *   → 탈퇴 후 다시 가입하거나 다른 계정으로 로그인하면 새 계정 기준으로 한 번 더 뜸
 * - store/bedAlert.ts 와 같은 방식
 */
import { useSyncExternalStore } from 'react'
import { getUserId } from '../features/auth/tokenStorage'

const STORAGE_KEY = 'onbam.tutorial.home'
const listeners = new Set<() => void>()
const memory = new Set<string>() // 저장이 막혀 있을 때 이번 실행 동안 쓰는 값 (봤음으로 저장한 키 목록)

/** 지금 로그인한 계정의 저장 이름. 로그인 정보가 없으면 계정 번호 없이 */
function tutorialKey() {
  const userId = getUserId()
  return userId == null ? STORAGE_KEY : `${STORAGE_KEY}.${userId}`
}

export function getTutorialSeen() {
  const key = tutorialKey()
  try {
    if (localStorage.getItem(key) === 'seen') return true
  } catch {
    // 아래 memory 값
  }
  return memory.has(key)
}

export function setTutorialSeen() {
  const key = tutorialKey()
  memory.add(key)
  try {
    localStorage.setItem(key, 'seen')
  } catch {
    // 저장이 막혀 있어도 이번 실행 동안은 memory 값 사용
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useTutorialSeen() {
  return useSyncExternalStore(subscribe, getTutorialSeen)
}
