/**
 * [features/report/emotionRecovery.ts] 감정 회복 계산 (일일 리포트 '감정 회복' 차트 · 월간 달력 심화/유지/완화)
 * - 값(level): 그 순간 가장 크게 느낀 감정의 점수 0~100 (DB emotion_analyses.score × 100)
 *   서버가 startLevel / endLevel 을 주면 그 값, 없으면 감정 6개 점수 중 가장 큰 값
 * - 회복 구간: 40~60. 이 구간에 가까울수록 잠들기에 도움이 되는 상태
 * - 회복 구간까지 거리: 60 보다 크면 (값 - 60), 40 보다 작으면 (40 - 값), 구간 안이면 0
 * - 대화 한 번의 변화: 대화 끝 거리가 대화 시작 거리보다
 *   5 넘게 줄면 '완화(better)', 5 넘게 늘면 '심화(worse)', 그 사이면 '유지(same)'
 * - 하루의 변화(달력 점): 그날 마지막 대화 기준
 */
import type { EmotionId } from '../../constants/emotions'
import type { ConversationDetails, EmotionChange, EmotionScores } from './reportDay'
import { isReportEmotion, REPORT_EMOTIONS, type ReportEmotionId } from './reportEmotions'

export const RECOVERY_MIN = 40
export const RECOVERY_MAX = 60
const CHANGE_THRESHOLD = 5

/** 회복 구간(40~60)까지의 거리 */
export function recoveryDistance(level: number) {
  return Math.max(0, level - RECOVERY_MAX, RECOVERY_MIN - level)
}

/** 감정 6개 점수 중 가장 큰 감정 (점수가 없으면 null) */
function strongest(scores?: EmotionScores): { emotion: ReportEmotionId; level: number } | null {
  if (!scores) return null
  let best: { emotion: ReportEmotionId; level: number } | null = null
  for (const { id } of REPORT_EMOTIONS) {
    const level = scores[id]
    if (typeof level === 'number' && (!best || level > best.level)) best = { emotion: id, level }
  }
  return best
}

export type EmotionPoint = { emotion: ReportEmotionId | null; level: number }

/** 대화 시작 · 끝의 감정과 값. 값을 알 수 없으면 null */
export function emotionPoint(conversation: ConversationDetails, at: 'start' | 'end'): EmotionPoint | null {
  const scores = at === 'start' ? conversation.startScores : conversation.endScores
  const explicitLevel = at === 'start' ? conversation.startLevel : conversation.endLevel
  const explicitEmotion: EmotionId | undefined = at === 'start' ? conversation.start : conversation.end
  const top = strongest(scores)
  const level = explicitLevel ?? top?.level
  if (level === undefined) return null
  const named = explicitEmotion ?? null
  const emotion = isReportEmotion(named) ? named : top?.emotion ?? null
  return { emotion, level: Math.round(Math.min(100, Math.max(0, level))) }
}

/** 대화 한 번의 변화 (값을 모르면 undefined) */
export function conversationChange(conversation: ConversationDetails): EmotionChange | undefined {
  const start = emotionPoint(conversation, 'start')
  const end = emotionPoint(conversation, 'end')
  if (!start || !end) return undefined
  const diff = recoveryDistance(end.level) - recoveryDistance(start.level)
  if (diff < -CHANGE_THRESHOLD) return 'better'
  if (diff > CHANGE_THRESHOLD) return 'worse'
  return 'same'
}

/** 하루의 변화: 그날 마지막 대화 기준 */
export function dayChange(conversations: readonly ConversationDetails[]): EmotionChange | undefined {
  const last = conversations[conversations.length - 1]
  return last ? conversationChange(last) : undefined
}

export const CHANGE_LABEL: Record<EmotionChange, string> = { worse: '심화', same: '유지', better: '완화' }
