/**
 * [pages/chat] 7. 챗봇 – 텍스트 대화 화면 (85% 바텀시트)
 * - 디자인 시트 "app 5-1 · 챗봇 – 텍스트 대화" 기준
 * - 손잡이를 아래로 끌거나 누르면 시트가 내려가고 '대화 이어가기' 버튼이 나타남
 * - 왼쪽 마이크 버튼 → 음성 대화로 전환
 * - 지금은 디자인 시트의 예시 대화 (TODO: features/chat 의 API 연결)
 */
import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { ArrowUpIcon, ChatIcon, MicIcon, PencilIcon } from '../../components/common/icons'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import EmotionReportPage from '../my/EmotionReportPage'
import styles from './Chat.module.css'

type Message = { id: number; from: 'bot' | 'me'; text: string }

const SAMPLE: Message[] = [
  { id: 1, from: 'bot', text: '몽글이, 오늘 하루는 어땠어? 편하게 이야기해 줘.' },
  { id: 2, from: 'me', text: '회사에서 발표가 있었는데 생각보다 잘 안 됐어.' },
  { id: 3, from: 'bot', text: '준비 많이 했을 텐데 속상했겠다. 어떤 순간이 제일 마음에 남았어?' },
  { id: 4, from: 'me', text: '질문에 대답을 제대로 못 한 게 계속 생각나.' },
  { id: 5, from: 'bot', text: '그 장면이 자꾸 떠오르는구나. 그래도 끝까지 해낸 건 너야. 지금 몸은 좀 어때?' },
]

const SHEET_HEIGHT = 552
const CLOSE_DISTANCE = 140

type Props = {
  onSwitchToVoice?: () => void
}

export default function TextChatPage({ onSwitchToVoice }: Props) {
  const bamtori = BAMTORI_BY_ID.dan // TODO: 사용자가 고른 밤토리 (store)
  const [messages, setMessages] = useState<Message[]>(SAMPLE)
  const [input, setInput] = useState('')
  const [closed, setClosed] = useState(false)
  const [dragY, setDragY] = useState(0)
  const [dragging, setDragging] = useState(false)
  const startY = useRef(0)

  const offset = closed ? SHEET_HEIGHT + 20 : dragY
  const transition = dragging ? 'none' : 'transform 0.3s ease, opacity 0.3s ease'

  const send = (e: FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text) return
    setMessages((prev) => [...prev, { id: Date.now(), from: 'me', text }])
    setInput('')
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    startY.current = e.clientY
    e.currentTarget.setPointerCapture(e.pointerId)
    setDragging(true)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging) setDragY(Math.max(0, e.clientY - startY.current))
  }
  const onUp = () => {
    if (!dragging) return
    setDragging(false)
    if (dragY > CLOSE_DISTANCE) setClosed(true)
    setDragY(0)
  }

  return (
    <div className="screen">
      <div className={styles.behind} aria-hidden="true">
        <EmotionReportPage />
      </div>
      <div
        className={styles.textDim}
        aria-hidden="true"
        style={{ opacity: Math.max(0, 1 - offset / SHEET_HEIGHT), transition }}
      />

      {closed && (
        <button type="button" className={styles.reopen} onClick={() => setClosed(false)}>
          <ChatIcon size={18} />
          대화 이어가기
        </button>
      )}

      <section
        aria-label={`${bamtori.name}와 텍스트 대화`}
        className={styles.textSheet}
        style={{ height: SHEET_HEIGHT, transform: `translateY(${offset}px)`, transition }}
      >
        <div className={styles.dragArea} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <button type="button" aria-label="대화창 내리기" className={styles.handleButton} onClick={() => setClosed(true)}>
            <span className={styles.handle} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.textHeader}>
          <div className={styles.textTitle}>
            <img src={bamtori.image} alt="" className={styles.headerTory} />
            <span>{bamtori.name}</span>
          </div>
          <button type="button" className={styles.newChat}>
            <PencilIcon size={16} />
            새 채팅
          </button>
        </div>

        <div className={styles.messages}>
          <span className={styles.timestamp}>오늘 오후 10:42</span>
          {messages.map((m) =>
            m.from === 'bot' ? (
              <div key={m.id} className={styles.botRow}>
                <img src={bamtori.image} alt="" className={styles.botAvatar} />
                <div className={styles.botBubble}>{m.text}</div>
              </div>
            ) : (
              <div key={m.id} className={styles.myBubble}>
                {m.text}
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
      </section>
    </div>
  )
}
