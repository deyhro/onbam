/**
 * [store/tutorial.ts] 홈 튜토리얼을 봤는지 (이 기기에 기억)
 * - '건너뛰기' 또는 '시작하기'를 누르면 봤음으로 저장 → 다음부터 홈에서 다시 뜨지 않음
 * - 이 기기의 localStorage 에 기억 (없으면 아직 안 봄). 앱을 다시 깔거나 다른 기기에서는 한 번 더 뜸
 * - store/bedAlert.ts 와 같은 방식
 */
import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'onbam.tutorial.home'
const listeners = new Set<() => void>()
let memory = false // 저장이 막혀 있을 때 이번 실행 동안 쓰는 값

export function getTutorialSeen() {
  try {
    if (localStorage.getItem(STORAGE_KEY) === 'seen') return true
  } catch {
    // 아래 memory 값
  }
  return memory
}

export function setTutorialSeen() {
  memory = true
  try {
    localStorage.setItem(STORAGE_KEY, 'seen')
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
