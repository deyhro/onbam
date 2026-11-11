/**
 * [pages/chat] 7. 챗봇 – 텍스트 대화 화면 (85% 바텀시트)
 * - 디자인 시트 "app 5-1 · 챗봇 – 텍스트 대화" 기준
 * - 시트가 닫히는 경우: 손잡이를 아래로 끌기 / 손잡이 누르기 / 시트 바깥(어두운 부분) 누르기
 *   → 닫히면 '대화 이어가기' 버튼이 나타남
 * - 위쪽 밤토리 이미지·이름을 누르면 밤토리 4종 선택 팝업(BamtoriSheet) → 대화 상대가 바뀜
 * - '새 채팅'을 누르면 대화 내용이 지워지고 밤토리의 첫 인사부터 다시 시작
 * - 왼쪽 마이크 버튼 → 음성 대화로 전환
 * - 지금은 디자인 시트의 예시 대화 (TODO: features/chat 의 API 연결)
 */
import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUpIcon, ChatIcon, MicIcon, PencilIcon } from '../../components/common/icons'
import { BAMTORI_BY_ID, type BamtoriId } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import BamtoriSheet from '../../features/onboarding/components/BamtoriSheet'
import EmotionReportPage from '../my/EmotionReportPage'
import styles from './Chat.module.css'

type Message = { id: number; from: 'bot' | 'me'; text: string }

const NICKNAME = '몽글이' // TODO: store/ 의 닉네임
const GREETING = `${NICKNAME}, 오늘 하루는 어땠어? 편하게 이야기해 줘.`

const SAMPLE: Message[] = [
  { id: 1, from: 'bot', text: GREETING },
  { id: 2, from: 'me', text: '회사에서 발표가 있었는데 생각보다 잘 안 됐어.' },
  { id: 3, from: 'bot', text: '준비 많이 했을 텐데 속상했겠다. 어떤 순간이 제일 마음에 남았어?' },
  { id: 4, from: 'me', text: '질문에 대답을 제대로 못 한 게 계속 생각나.' },
  { id: 5, from: 'bot', text: '그 장면이 자꾸 떠오르는구나. 그래도 끝까지 해낸 건 너야. 지금 몸은 좀 어때?' },
]

const SHEET_HEIGHT = 552
const CLOSE_DISTANCE = 140

/** '오늘 오후 10:42' 형식 */
function todayLabel(date: Date) {
  const h = date.getHours()
  const ampm = h < 12 ? '오전' : '오후'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `오늘 ${ampm} ${h12}:${String(date.getMinutes()).padStart(2, '0')}`
}

export default function TextChatPage() {
  const navigate = useNavigate()
  const [bamtoriId, setBamtoriId] = useState<BamtoriId>('dan') // TODO: store/ 와 연결
  const bamtori = BAMTORI_BY_ID[bamtoriId]
  const [messages, setMessages] = useState<Message[]>(SAMPLE)
  const [startedAt, setStartedAt] = useState('오늘 오후 10:42')
  const [input, setInput] = useState('')
  const [closed, setClosed] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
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

  /** 새 채팅: 대화 내용을 지우고 밤토리 첫 인사부터 다시 */
  const resetChat = () => {
    setMessages([{ id: Date.now(), from: 'bot', text: GREETING }])
    setStartedAt(todayLabel(new Date()))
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
        <EmotionReportPage showChatButton={false} />
      </div>
      {/* 시트 바깥(어두운 부분)을 누르면 채팅창이 닫힘 */}
      <div
        className={`${styles.textDim} ${closed ? '' : styles.textDimActive}`}
        aria-hidden="true"
        style={{ opacity: Math.max(0, 1 - offset / SHEET_HEIGHT), transition }}
        onClick={() => setClosed(true)}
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
          <button
            type="button"
            aria-label={`${bamtori.name}, 밤토리 바꾸기`}
            className={styles.textTitle}
            onClick={() => setPickerOpen(true)}
          >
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
              <div key={m.id} className={styles.myBubble}>
                {m.text}
              </div>
            ),
          )}
        </div>

        <form className={styles.inputBar} onSubmit={send}>
          <button
            type="button"
            aria-label="음성으로 대화하기"
            className={styles.roundButton}
            onClick={() => navigate(ROUTES.VOICE_CHAT, { replace: true })}
          >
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

      {pickerOpen && (
        <BamtoriSheet
          value={bamtoriId}
          onClose={() => setPickerOpen(false)}
          onSave={(id) => {
            setBamtoriId(id)
            setPickerOpen(false)
          }}
        />
      )}
    </div>
  )
}
