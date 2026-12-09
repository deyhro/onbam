import { apiRequest } from '../../api/client'
import { getAccessToken } from '../auth/tokenStorage'
import type { BamtoriId } from '../../constants/bamtori'

type SavedTurn = { chatId: number; userMessageId: number; assistantMessageId: number }
type EndedChat = { chatId: number | null; ended: boolean }
export type ChatActivity = { chatId: number | null; occurredAt: string }
export type StoredChatMessage = {
  messageId: number
  chatId: number
  sender: 'USER' | 'AI'
  content: string
  inputType: 'TEXT' | 'VOICE'
  characterType: string | null
  createdAt: string
  sleepStabilityScore?: number | null
}
export type ChatHistoryPage = {
  messages: StoredChatMessage[]
  nextCursor: number | null
  hasMore: boolean
}

/** 이전 대화는 최근 50건씩 읽고, beforeId로 더 오래된 기록을 가져옵니다. */
export async function loadChatHistory(beforeId: number | null = null): Promise<ChatHistoryPage | null> {
  if (!getAccessToken()) return null
  const query = new URLSearchParams({ limit: '50' })
  if (beforeId !== null) query.set('beforeId', String(beforeId))
  return apiRequest<ChatHistoryPage>(`/api/chat/messages?${query}`)
}

/** 사용자의 발화 시각을 답변 생성 전에 서버에서 기록합니다. 발화 내용은 보내지 않습니다. */
export async function recordChatActivity(characterType: BamtoriId): Promise<ChatActivity | null> {
  if (!getAccessToken()) return null
  return apiRequest<ChatActivity>('/api/chat/activity', {
    method: 'POST',
    body: JSON.stringify({ characterType }),
  })
}

/** 완성된 한 턴을 Spring 서버에 저장합니다. 로그인 전 채팅은 저장하지 않습니다. */
export async function saveChatTurn(turn: {
  userMessage: string
  assistantMessage: string
  characterType: BamtoriId
  inputType: 'VOICE' | 'TEXT'
  emotionAnalysis: Record<string, unknown>
  chatId: number | null
  userActivityAt: string
}): Promise<SavedTurn | null> {
  if (!getAccessToken()) return null
  return apiRequest<SavedTurn>('/api/chat/turns', {
    method: 'POST',
    body: JSON.stringify(turn),
  })
}

/**
 * [12/2 추가] 사용자가 대화를 직접 끝냄 (대화창 닫기 · 바깥 누르기 · 새 채팅) → 서버에 USER_END 로 저장
 * - POST /api/chat/end (Body 없음) : 서버가 지금 하고 있는 대화를 AI 요약 후 종료
 * - 응답 { chatId, ended } : 끝낼 대화가 없으면 { chatId: null, ended: false }
 * - 로그인 전 채팅은 서버에 대화가 없으므로 부르지 않음
 */
export async function endChat(): Promise<EndedChat | null> {
  if (!getAccessToken()) return null
  return apiRequest<EndedChat>('/api/chat/end', { method: 'POST' })
}
