/**
 * [features/chat/components/TextChatSheet.tsx] 텍스트 대화 바텀시트 (85% 높이)
 * - 디자인 시트 "app 5-1 · 챗봇 – 텍스트 대화" 기준
 * - 텍스트 대화를 연 화면(메인 홈, 마이페이지 등) 위로 올라옴. 뒤 화면은 그대로 남아 있음 (ChatLayer 가 띄움)
 * - 닫히는 경우: 시트 바깥(어두운 부분) 누르기 / 상단 터치 바를 아래로 끌어내리기 → onClose (텍스트 대화 종료)
 * - 위쪽 밤토리 이미지·이름 → onPickBamtori (밤토리 선택 팝업)
 * - '새 채팅' → 공유 대화 내용을 지우고 밤토리의 첫 인사부터 다시 시작
 * - 왼쪽 마이크 버튼 → onSwitchToVoice (음성 대화로 전환)
 * - 음성·텍스트 대화의 실제 메시지를 같은 순서로 표시
 */
import { Fragment, useEffect, useRef, useState, type FormEvent } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import { ArrowUpIcon, MicIcon, PencilIcon } from '../../../components/common/icons'
import { BAMTORI_BY_ID, type BamtoriId } from '../../../constants/bamtori'
import type { ChatMessage, SendChatMessage } from '../chatMessages'
import styles from './TextChatSheet.module.css'

const greeting = (nickname: string) => `${nickname}, 오늘 하루는 어땠어? 편하게 이야기해 줘.`

/** '오늘 오후 10:42' 형식 */
function todayLabel(date: Date) {
  const h = date.getHours()
  const ampm = h < 12 ? '오전' : '오후'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `오늘 ${ampm} ${h12}:${String(date.getMinutes()).padStart(2, '0')}`
}

function dateLabel(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('ko-KR', {
    year: 'numeric', month: 'long', day: 'numeric',
  })
}

type Props = {
  bamtoriId: BamtoriId
  nickname: string
  onClose: () => void
  skipEntrance?: boolean
  onSwitchToVoice?: () => void
  onSleepMode?: () => void
  onPickBamtori?: () => void
  messages: ChatMessage[]
  startedAt: Date
  onSendMessage: SendChatMessage
  onResetChat: () => void
  hasMoreHistory: boolean
  loadingHistory: boolean
  historyError: boolean
  onLoadOlder: () => Promise<void>
}

export default function TextChatSheet({ bamtoriId, nickname, onClose, skipEntrance, onSwitchToVoice, onSleepMode, onPickBamtori, messages, startedAt, onSendMessage, onResetChat, hasMoreHistory, loadingHistory, historyError, onLoadOlder }: Props) {
  const bamtori = BAMTORI_BY_ID[bamtoriId]
  const [input, setInput] = useState('')
  const [lastExistingClientId] = useState(() => messages.reduce((last, message) => Math.max(last, message.clientId ?? 0), 0))
  const messagesRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (messagesRef.current) messagesRef.current.scrollTop = messagesRef.current.scrollHeight
  }, [messages])

  const send = async (e: FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text) return
    setInput('')
    try {
      await onSendMessage(text, bamtoriId)
    } catch (error) {
      console.error('[온밤] 텍스트 챗봇 요청 실패', error)
    }
  }

  /** 새 채팅: 대화 내용을 지우고 밤토리 첫 인사부터 다시 */
  const resetChat = () => {
    onResetChat()
    setInput('')
  }

  const loadOlder = async () => {
    const list = messagesRef.current
    const distanceFromBottom = list ? list.scrollHeight - list.scrollTop : 0
    await onLoadOlder()
    requestAnimationFrame(() => {
      if (list) list.scrollTop = list.scrollHeight - distanceFromBottom
    })
  }

  return (
    <BottomSheet label={`${bamtori.name}와 텍스트 대화`} height="85%" dim="strong" showCloseButton onClose={onClose} skipEntrance={skipEntrance} instantClose className={`${styles.sheet} chat-transition-sheet`}>
      <div className={styles.textHeader}>
        <button type="button" aria-label={`${bamtori.name}, 밤토리 바꾸기`} className={styles.textTitle} onClick={onPickBamtori}>
          <img src={bamtori.image} alt="" className={styles.headerTory} data-chat-transition="avatar" />
          <span>{bamtori.name}</span>
        </button>
        <button type="button" className={styles.newChat} onClick={resetChat}>
          <PencilIcon size={16} />
          새 채팅
        </button>
      </div>

      <div ref={messagesRef} className={styles.messages}>
        {(hasMoreHistory || historyError) && (
          <button type="button" className={styles.loadMore} onClick={loadOlder} disabled={loadingHistory}>
            {loadingHistory ? '불러오는 중…' : historyError ? '이전 대화 다시 불러오기' : '이전 대화 더 보기'}
          </button>
        )}
        {loadingHistory && messages.length === 0 && <span className={styles.timestamp}>이전 대화를 불러오는 중…</span>}
        {!loadingHistory && messages.length === 0 && (
          <>
            <span className={styles.timestamp}>{todayLabel(startedAt)}</span>
            <div className={styles.botRow}>
              <img src={bamtori.image} alt="" className={styles.botAvatar} />
              <div className={styles.botBubble}>{greeting(nickname)}</div>
            </div>
          </>
        )}
        {messages.map((m, index) => (
          <Fragment key={m.clientId ?? m.id}>
            {m.createdAt && (index === 0 || dateLabel(messages[index - 1].createdAt ?? '') !== dateLabel(m.createdAt)) && (
              <span className={styles.timestamp}>{dateLabel(m.createdAt)}</span>
            )}
            {m.from === 'bot' ? (
              <div className={styles.botRow}>
                <img src={BAMTORI_BY_ID[m.personaId ?? bamtoriId].image} alt="" className={styles.botAvatar} />
                <div className={`${styles.botBubble} ${(m.clientId ?? 0) > lastExistingClientId ? styles.bubbleEnter : ''}`}>
                  {m.text}
                </div>
              </div>
            ) : (
              <div className={`${styles.myRow} ${(m.clientId ?? 0) > lastExistingClientId ? styles.bubbleEnter : ''}`}>
                <div className={styles.myBubble}>{m.text}</div>
                {m.emotion && <span className={styles.emotionResult}>{m.emotion}</span>}
              </div>
            )}
          </Fragment>
        ))}
      </div>

      {onSleepMode && (
        <button type="button" className={styles.restOffer} onClick={onSleepMode}>휴식 모드 켜기</button>
      )}
      <form className={styles.inputBar} onSubmit={send}>
        <button type="button" aria-label="음성으로 대화하기" className={styles.roundButton} data-chat-transition="microphone" onClick={onSwitchToVoice}>
          <MicIcon size={20} />
        </button>
        <label htmlFor="chatInput" className="sr-only">
          메시지 입력
        </label>
        <input
          id="chatInput"
          type="text"
          value={input}
          placeholder="마음을 편하게 적어보세요."
          className={styles.chatInput}
          onChange={(e) => setInput(e.target.value)}
        />
        <button type="submit" aria-label="보내기" className={styles.sendButton} data-chat-transition="composer">
          <ArrowUpIcon size={18} />
        </button>
      </form>
    </BottomSheet>
  )
}
