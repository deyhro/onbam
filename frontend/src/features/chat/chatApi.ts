const apiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8081'
const chatUrl = (import.meta.env.VITE_CHAT_URL as string | undefined)
  ?? `${new URL(apiUrl).protocol}//${new URL(apiUrl).hostname}:8000`

export type ChatTurn = { role: 'user' | 'assistant'; content: string }
export type ChatRestState = { scores: number[]; offerShown: boolean }

export type ChatReply = {
  reply: string
  speech_style: string
  recent_stability_scores: number[]
  rest_offer_shown: boolean
  suggest_rest_mode: boolean
  rest_reason: string
  rest_confirmation_requested?: boolean
  emotion_analysis: {
    major_emotions: string[]
    arousal_score: number
    sleep_stability_score?: number
    [key: string]: unknown
  }
}

type ChatStreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'final'; result: ChatReply }
  | { type: 'error'; message: string }

function replyRequestBody(
  userMessage: string,
  personaId: string,
  history: ChatTurn[],
  speechStyle: string | null,
  restState: ChatRestState,
  voiceRestConfirmation = false,
) {
  return JSON.stringify({
    user_message: userMessage,
    persona_id: personaId,
    history,
    speech_style: speechStyle,
    recent_stability_scores: restState.scores,
    rest_offer_shown: restState.offerShown,
    voice_rest_confirmation: voiceRestConfirmation,
  })
}

export async function requestChatReply(
  userMessage: string,
  personaId: string,
  history: ChatTurn[],
  speechStyle: string | null,
  restState: ChatRestState,
): Promise<ChatReply> {
  const response = await fetch(`${chatUrl}/chat/reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: replyRequestBody(userMessage, personaId, history, speechStyle, restState),
  })
  if (!response.ok) throw new Error(`챗봇 요청 실패 (${response.status})`)
  return response.json() as Promise<ChatReply>
}

export async function requestChatReplyStream(
  userMessage: string,
  personaId: string,
  history: ChatTurn[],
  speechStyle: string | null,
  restState: ChatRestState,
  onDelta: (text: string) => void,
  voiceRestConfirmation = false,
): Promise<ChatReply> {
  const response = await fetch(`${chatUrl}/chat/reply/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: replyRequestBody(userMessage, personaId, history, speechStyle, restState, voiceRestConfirmation),
  })
  if (!response.ok) throw new Error(`챗봇 요청 실패 (${response.status})`)
  if (!response.body) throw new Error('챗봇 응답 스트림을 읽을 수 없습니다.')

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finalResult: ChatReply | null = null
  const handleLine = (line: string) => {
    if (!line.trim()) return
    const event = JSON.parse(line) as ChatStreamEvent
    if (event.type === 'delta') onDelta(event.text)
    if (event.type === 'final') finalResult = event.result
    if (event.type === 'error') throw new Error(event.message)
  }

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      lines.forEach(handleLine)
    }
    buffer += decoder.decode()
    handleLine(buffer)
  } finally {
    reader.releaseLock()
  }
  if (!finalResult) throw new Error('챗봇 최종 응답이 도착하지 않았습니다.')
  return finalResult
}
