import type { BamtoriId } from '../../constants/bamtori'
import { getAccessToken } from '../auth/tokenStorage'

const baseUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8081'

/** Typecast credentials stay on the Spring server. Only voice chat calls this route. */
export async function createChatSpeech(text: string, characterType: BamtoriId, signal: AbortSignal): Promise<Blob> {
  const token = getAccessToken()
  if (!token) throw new Error('음성 재생에는 로그인이 필요해요.')
  const response = await fetch(`${baseUrl}/api/chat/speech`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text, characterType }),
    signal,
  })
  if (!response.ok) throw new Error(`음성 생성에 실패했어요 (${response.status})`)
  return response.blob()
}
