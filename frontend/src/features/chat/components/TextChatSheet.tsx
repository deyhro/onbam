/**
 * [features/chat/components/TextChatSheet.tsx] 텍스트 대화 바텀시트 (85% 높이)
 * - 디자인 시트 "app 5-1 · 챗봇 – 텍스트 대화" 기준
 * - 텍스트 대화를 연 화면(메인 홈, 마이페이지 등) 위로 올라옴. 뒤 화면은 그대로 남아 있음 (ChatLayer 가 띄움)
 * - 닫히는 경우: 시트 바깥(어두운 부분) 누르기 / 상단 터치 바를 아래로 끌어내리기 → onClose (텍스트 대화 종료)
 * - 위쪽 밤토리 이미지·이름 → onPickBamtori (밤토리 선택 팝업)
 * - '새 채팅' → 대화 내용을 지우고 밤토리의 첫 인사부터 다시 시작
 * - 왼쪽 마이크 버튼 → onSwitchToVoice (음성 대화로 전환)
 * - 지금은 디자인 시트의 예시 대화 (TODO: features/chat 의 API 연결)
 */
import { useState, type FormEvent } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import { ArrowUpIcon, MicIcon, PencilIcon } from '../../../components/common/icons'
import { BAMTORI_BY_ID, type BamtoriId } from '../../../constants/bamtori'
import { analyzeEmotion } from '../emotionApi'
import styles from './TextChatSheet.module.css'

type Message = { id: number; from: 'bot' | 'me'; text: string; emotion?: string }

const greeting = (nickname: string) => `${nickname}, 오늘 하루는 어땠어? 편하게 이야기해 줘.`

const sample = (nickname: string): Message[] => [
  { id: 1, from: 'bot', text: greeting(nickname) },
  { id: 2, from: 'me', text: '회사에서 발표가 있었는데 생각보다 잘 안 됐어.' },
  { id: 3, from: 'bot', text: '준비 많이 했을 텐데 속상했겠다. 어떤 순간이 제일 마음에 남았어?' },
  { id: 4, from: 'me', text: '질문에 대답을 제대로 못 한 게 계속 생각나.' },
  { id: 5, from: 'bot', text: '그 장면이 자꾸 떠오르는구나. 그래도 끝까지 해낸 건 너야. 지금 몸은 좀 어때?' },
]

/** '오늘 오후 10:42' 형식 */
function todayLabel(date: Date) {
  const h = date.getHours()
  const ampm = h < 12 ? '오전' : '오후'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `오늘 ${ampm} ${h12}:${String(date.getMinutes()).padStart(2, '0')}`
}

type Props = {
  bamtoriId: BamtoriId
  nickname: string
  onClose: () => void
  onSwitchToVoice?: () => void
  onPickBamtori?: () => void
}

export default function TextChatSheet({ bamtoriId, nickname, onClose, onSwitchToVoice, onPickBamtori }: Props) {
  const bamtori = BAMTORI_BY_ID[bamtoriId]
  const [messages, setMessages] = useState<Message[]>(() => sample(nickname))
  const [startedAt, setStartedAt] = useState('오늘 오후 10:42')
  const [input, setInput] = useState('')

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text) return
    const id = Date.now() + Math.random()
    setMessages((prev) => [...prev, { id, from: 'me', text, emotion: '감정 분석 중…' }])
    setInput('')
    try {
      const result = await analyzeEmotion(text)
      setMessages((prev) => prev.map((message) => message.id === id
        ? { ...message, emotion: `감정: ${result.emotions.join(', ')} · 각성도 ${result.arousal_score}/100` }
        : message))
    } catch {
      setMessages((prev) => prev.map((message) => message.id === id
        ? { ...message, emotion: '감정 분석에 실패했습니다.' }
        : message))
    }
  }

  /** 새 채팅: 대화 내용을 지우고 밤토리 첫 인사부터 다시 */
  const resetChat = () => {
    setMessages([{ id: Date.now(), from: 'bot', text: greeting(nickname) }])
    setStartedAt(todayLabel(new Date()))
    setInput('')
  }

  return (
    <BottomSheet label={`${bamtori.name}와 텍스트 대화`} height="85%" dim="strong" onClose={onClose} className={styles.sheet}>
      <div className={styles.textHeader}>
        <button type="button" aria-label={`${bamtori.name}, 밤토리 바꾸기`} className={styles.textTitle} onClick={onPickBamtori}>
          <img src={bamtori.image} alt="" className={styles.headerTory} />
          <span>{bamtori.name}</span>
        </button>
        <button type="button" className={styles.newChat} onClick={resetChat}>
          <PencilIcon size={16} />
          새 채팅
        </button>
      </div>

      <div className={styles.messages}>
        <span className={styles.timestamp}>{startedAt}</span>
        {messages.map((m) =>
          m.from === 'bot' ? (
            <div key={m.id} className={styles.botRow}>
              <img src={bamtori.image} alt="" className={styles.botAvatar} />
              <div className={styles.botBubble}>{m.text}</div>
            </div>
          ) : (
            <div key={m.id} className={styles.myRow}>
              <div className={styles.myBubble}>{m.text}</div>
              {m.emotion && <span className={styles.emotionResult}>{m.emotion}</span>}
            </div>
          ),
        )}
      </div>

      <form className={styles.inputBar} onSubmit={send}>
        <button type="button" aria-label="음성으로 대화하기" className={styles.roundButton} onClick={onSwitchToVoice}>
          <MicIcon size={20} />
        </button>
        <label htmlFor="chatInput" className="sr-only">
          메시지 입력
        </label>
        <input
          id="chatInput"
          type="text"
          value={input}
          placeholder="마음을 편하게 적어보세요"
          className={styles.chatInput}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" aria-label="보내기" className={styles.sendButton}>
          <ArrowUpIcon size={18} />
        </button>
      </form>
    </BottomSheet>
  )
}
