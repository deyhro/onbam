/**
 * [store/bedAlert.ts] 설정 '취침 알림' 켜기/끄기 (임시 전역 상태)
 * - 켜져 있으면 매일 취침 30분 전에 상태바 알림 (native/notifications, features/routine/BedtimeNotification)
 * - 이 기기의 localStorage 에 기억 (없으면 켜짐)
 * - TODO: 서버 사용자 설정 연결 후 교체
 */
import { useSyncExternalStore } from 'react'

const STORAGE_KEY = 'onbam.bedAlert'
const listeners = new Set<() => void>()
let memory: boolean | null = null // 저장이 막혀 있을 때 이번 실행 동안 쓰는 값

export function getBedAlert() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved !== null) return saved === 'on'
  } catch {
    // 아래 기본값
  }
  return memory ?? true
}

export function setBedAlert(on: boolean) {
  memory = on
  try {
    localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off')
  } catch {
    // 저장이 막혀 있어도 이번 실행 동안은 memory 값 사용
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useBedAlert() {
  return useSyncExternalStore(subscribe, getBedAlert)
}
