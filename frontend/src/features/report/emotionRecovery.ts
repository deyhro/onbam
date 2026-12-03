/**
 * [features/report/emotionRecovery.ts] 감정 변화 판정 (일일 리포트 '감정 완화' 차트 · 대화 목록 · 월간 달력 악화/유지/완화)
 * - 점수: 대화 시작 · 끝의 감정 완화 점수 0~100 (백엔드 startStabilityScore · endStabilityScore = AI 서버 값)
 * - 판정은 AI 서버(chatbot_engine._compute_recovery_metrics)와 같은 기준 (12/3 변경)
 *   끝 점수 - 시작 점수가 10 이상이면 '완화(better)', -10 이하면 '악화(worse)', 그 사이면 '유지(same)'
 *   ※ AI 서버는 대화 중 위기 발화가 있으면 완화를 유지로 낮추는데, 이 정보는 프론트에 오지 않아 점수만으로 판정
 * - 하루의 변화(달력 점): 서버가 준 change 가 있으면 그 값, 없으면 그날 마지막 대화 기준 (features/report/reportDay)
 */
import type { ConversationDetails, EmotionChange } from './reportDay'

/** 완화 · 악화로 보는 최소 점수 차이 (AI 서버와 같은 값) */
const CHANGE_THRESHOLD = 10

/** 시작 · 끝 점수로 악화 · 유지 · 완화 판정 */
export function reliefChange(start: number, end: number): EmotionChange {
  const diff = end - start
  if (diff >= CHANGE_THRESHOLD) return 'better'
  if (diff <= -CHANGE_THRESHOLD) return 'worse'
  return 'same'
}

/** 대화 한 번의 변화 (점수를 모르면 undefined) */
export function conversationChange(conversation: ConversationDetails): EmotionChange | undefined {
  const { startRelief, endRelief } = conversation
  if (startRelief === undefined || endRelief === undefined) return undefined
  return reliefChange(startRelief, endRelief)
}

/** 하루의 변화: 그날 마지막 대화 기준 */
export function dayChange(conversations: readonly ConversationDetails[]): EmotionChange | undefined {
  const last = conversations[conversations.length - 1]
  return last ? conversationChange(last) : undefined
}

export const CHANGE_LABEL: Record<EmotionChange, string> = { worse: '악화', same: '유지', better: '완화' }
