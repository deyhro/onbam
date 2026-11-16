/**
 * [constants/morningSky.ts] 아침 하늘 색 (수면 만족도 점수별)
 * - 메인 홈·수면 만족도에서 기상 시간 ~ 취침 3시간 전에 보이는 아침 하늘 (components/common/MorningSky)
 * - 위: 옅은 살구빛(햇빛) → 아래: 하늘색. 수평선 없이 화면 전체가 하나의 하늘
 * - 0점도 '아침'은 아침 — 흐릿하고 차분한 새벽빛. 점수가 오를수록 해가 높이 뜨고 하늘이 맑고 밝아짐
 * - 아래 점수 사이 값은 색과 해 위치를 섞어서 씀 (슬라이더를 움직이면 부드럽게 바뀜)
 * - sky: 위→아래 그라데이션 5색 / sunY: 해 높이 (화면 높이 대비, 작을수록 위) / sunR: 해 반지름(px)
 *   glowR: 해 주변 빛 번짐 반지름(px) / glowIn·glowOut: 번짐 안쪽·바깥 색 / glowOpacity: 번짐 진하기
 */
export type MorningSkyKey = {
  score: number
  sky: [string, string, string, string, string]
  sunY: number
  sunR: number
  glowR: number
  glowIn: string
  glowOut: string
  glowOpacity: number
}

export const MORNING_SKY_KEYS: MorningSkyKey[] = [
  { score: 0, sky: ['#efcab6', '#f0d9c9', '#e6dfdc', '#ccd6e3', '#b6c8de'], sunY: 0.4, sunR: 20, glowR: 170, glowIn: '#fff3e4', glowOut: '#f4c4a2', glowOpacity: 0.42 },
  { score: 45, sky: ['#f2d3b8', '#f4dfcc', '#ece3da', '#d4e4f1', '#b6d5ee'], sunY: 0.28, sunR: 23, glowR: 225, glowIn: '#fff8ea', glowOut: '#fbd6b0', glowOpacity: 0.58 },
  { score: 55, sky: ['#f2d4b9', '#f5e1cd', '#eee7de', '#d3e7f4', '#b3d8f1'], sunY: 0.25, sunR: 23, glowR: 235, glowIn: '#fffaf0', glowOut: '#f8dcb4', glowOpacity: 0.6 },
  { score: 100, sky: ['#f1d4b6', '#f6e3cc', '#eef0ea', '#cfe9f8', '#a3d6f5'], sunY: 0.13, sunR: 26, glowR: 290, glowIn: '#fffdf5', glowOut: '#f9e2b4', glowOpacity: 0.8 },
]

/** 빛 입자 수: 점수만큼 (100점 = 36개) */
export const MORNING_MOTES_PER_POINT = 0.36

/** 화면이 열릴 때 해가 떠오르고 점수가 올라가는 시간 (ms) */
export const MORNING_INTRO_MS = 1800
