/**
 * [store/bamtori.ts] 사용자가 고른 밤토리 (임시 전역 상태)
 * - 설문 '밤토리 선택'·설정 '내 밤토리'·챗봇의 밤토리 바꾸기에서 저장하고,
 *   챗봇·수면 만족도 시트 등 밤토리 이미지를 보여주는 곳에서 읽음
 * - 이 기기의 localStorage 에 기억 (저장이 막혀 있으면 기본값 단밤토리)
 * - useBamtori(): 밤토리가 바뀌면 그 값을 쓰는 화면이 바로 다시 그려짐
 * - TODO: 상태관리 라이브러리·서버 사용자 정보 연결 후 교체
 */
import { useSyncExternalStore } from 'react'
import { BAMTORI_BY_ID, type BamtoriId } from '../constants/bamtori'

const STORAGE_KEY = 'onbam.bamtori'
const DEFAULT_BAMTORI: BamtoriId = 'dan'
const listeners = new Set<() => void>()

export function getBamtori(): BamtoriId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved && saved in BAMTORI_BY_ID ? (saved as BamtoriId) : DEFAULT_BAMTORI
  } catch {
    return DEFAULT_BAMTORI
  }
}

export function setBamtori(id: BamtoriId) {
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // 저장이 막혀 있어도 앱은 그대로 동작
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useBamtori() {
  return useSyncExternalStore(subscribe, getBamtori)
}
