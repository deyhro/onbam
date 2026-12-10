import type { BamtoriId } from '../../constants/bamtori'
import type { ChatReply } from './chatApi'

export type ChatMessage = {
  id: number
  clientId?: number
  from: 'bot' | 'me'
  text: string
  emotion?: string
  personaId?: BamtoriId
  createdAt?: string
}

export type SendChatMessage = (text: string, personaId: BamtoriId, onDelta?: (piece: string) => void, inputType?: 'TEXT' | 'VOICE') => Promise<ChatReply>
