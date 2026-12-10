/**
 * [features/chat/components/ChatLayer.tsx] 지금 화면 위에 띄우는 챗봇 시트 묶음
 * - 메인 홈 / 마이페이지 등 어떤 화면에서든 이 컴포넌트만 넣으면 그 화면을 뒷배경으로 둔 채 대화 시트가 올라옴
 * - mode: 'voice' (음성 대화) | 'text' (텍스트 대화) | null (닫힘)
 * - 음성 ↔ 텍스트 전환, 밤토리 선택 팝업, 수면모드 전환을 여기서 처리
 * - 부모 요소가 position: relative 여야 함 (.screen 클래스가 이미 relative)
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import { transitionPage } from '../../../app/pageTransition'
import { ROUTES } from '../../../constants/routes'
import { BAMTORI_BY_ID, type BamtoriId } from '../../../constants/bamtori'
import { setBamtori, useBamtori } from '../../../store/bamtori'
import { useNickname } from '../../../store/nickname'
import BamtoriSheet from '../../onboarding/components/BamtoriSheet'
import { syncSettings } from '../../settings/api'
import { requestChatReplyStream, type ChatReply, type ChatRestState, type ChatTurn } from '../chatApi'
import type { ChatMessage } from '../chatMessages'
import { endChat, loadChatHistory, recordChatActivity, saveChatTurn, type ChatActivity, type StoredChatMessage } from '../chatPersistenceApi'
import TextChatSheet from './TextChatSheet'
import VoiceChatSheet from './VoiceChatSheet'
import './ChatTransition.css'

export type ChatMode = 'voice' | 'text' | null

type Props = {
  mode: ChatMode
  onChange: (mode: ChatMode) => void
}

export default function ChatLayer({ mode, onChange }: Props) {
  const navigate = useNavigate()
  const bamtoriId = useBamtori() // 사용자가 고른 밤토리 (store/bamtori)
  const [picking, setPicking] = useState(false)
  const [skipEntrance, setSkipEntrance] = useState(false)
  const layerRef = useRef<HTMLDivElement>(null)
  const nickname = useNickname()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [offerRestMode, setOfferRestMode] = useState(false)
  const [startedAt, setStartedAt] = useState(() => new Date())
  const nextMessageId = useRef(1)
  const history = useRef<ChatTurn[]>([])
  const speechStyle = useRef<string | null>(null)
  const restState = useRef<ChatRestState>({ scores: [], offerShown: false })
  const sessionVersion = useRef(0)
  const pendingReply = useRef<Promise<void>>(Promise.resolve())
  const historyCursor = useRef<number | null>(null)
  const historyLoaded = useRef(false)
  const historyLoading = useRef(false)
  const [hasMoreHistory, setHasMoreHistory] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [historyError, setHistoryError] = useState(false)

  const loadOlderMessages = useCallback(async (initial = false) => {
    if (historyLoading.current) return
    historyLoading.current = true
    setLoadingHistory(true)
    setHistoryError(false)
    try {
      const page = await loadChatHistory(initial ? null : historyCursor.current)
      if (page) {
        const loaded: ChatMessage[] = page.messages.map((item: StoredChatMessage) => ({
          id: -item.messageId,
          from: item.sender === 'USER' ? 'me' : 'bot',
          text: item.content,
          createdAt: item.createdAt,
          emotion: typeof item.sleepStabilityScore === 'number'
            ? `수면 준비 안정도 ${item.sleepStabilityScore}/100` : undefined,
          personaId: item.characterType && item.characterType in BAMTORI_BY_ID
            ? item.characterType as BamtoriId : undefined,
        }))
        setMessages((previous) => {
          const existing = new Set(previous.map((message) => message.id))
          return [...loaded.filter((message) => !existing.has(message.id)), ...previous]
        })
        historyCursor.current = page.nextCursor
        setHasMoreHistory(page.hasMore)
      }
    } catch (error) {
      console.error('[온밤] 이전 대화 불러오기 실패', error)
      setHistoryError(true)
    } finally {
      historyLoading.current = false
      setLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    if (mode === 'text' && !historyLoaded.current) {
      historyLoaded.current = true
      void loadOlderMessages(true)
    }
  }, [mode, loadOlderMessages])

  const sendMessage = useCallback((text: string, personaId: BamtoriId, onDelta?: (piece: string) => void, inputType: 'TEXT' | 'VOICE' = 'TEXT'): Promise<ChatReply> => {
    const version = sessionVersion.current
    const userId = nextMessageId.current++
    const botId = nextMessageId.current++
    setOfferRestMode(false)
    setMessages((previous) => [
      ...previous,
      { id: userId, clientId: userId, from: 'me', text, emotion: '감정 분석 중…', createdAt: new Date().toISOString() },
      { id: botId, clientId: botId, from: 'bot', text: '…', personaId, createdAt: new Date().toISOString() },
    ])

    const run = async () => {
      if (version !== sessionVersion.current) throw new Error('대화가 초기화되었습니다.')
      let streamedReply = ''
      let activity: ChatActivity | null = null
      let activityError: unknown = null
      try {
        activity = await recordChatActivity(personaId)
      } catch (error) {
        activityError = error
        console.error('[온밤] 사용자 발화 시각 저장 실패', error)
      }
      try {
        const result = await requestChatReplyStream(text, personaId, history.current, speechStyle.current, restState.current, (piece) => {
          if (version !== sessionVersion.current) return
          streamedReply += piece
          setMessages((previous) => previous.map((message) => message.id === botId ? { ...message, text: streamedReply } : message))
          onDelta?.(piece)
        }, inputType === 'VOICE')
        if (version === sessionVersion.current) {
          const emotion = result.emotion_analysis
          const stability = typeof emotion.sleep_stability_score === 'number'
            ? ` · 수면 준비 안정도 ${emotion.sleep_stability_score}/100` : ''
          setMessages((previous) => previous.map((message) => {
            if (message.id === userId) return { ...message, emotion: `감정: ${emotion.major_emotions.join(', ')} · 각성도 ${emotion.arousal_score}/100${stability}` }
            if (message.id === botId) return { ...message, text: result.reply }
            return message
          }))
          const nextHistory: ChatTurn[] = [...history.current, { role: 'user', content: text }, { role: 'assistant', content: result.reply }]
          history.current = nextHistory.slice(-40)
          speechStyle.current = result.speech_style
          restState.current = {
            scores: result.recent_stability_scores,
            offerShown: result.rest_offer_shown,
          }
          if (nextMessageId.current === botId + 1) setOfferRestMode(result.suggest_rest_mode)
        }
        try {
          if (activityError) throw activityError
          if (activity) {
            const saved = await saveChatTurn({
              userMessage: text,
              assistantMessage: result.reply,
              characterType: personaId,
              inputType,
              emotionAnalysis: result.emotion_analysis,
              chatId: activity.chatId,
              userActivityAt: activity.occurredAt,
            })
            if (saved && version === sessionVersion.current) {
              setMessages((previous) => {
                const byId = new Map<number, ChatMessage>()
                for (const message of previous) {
                  const id = message.id === userId ? -saved.userMessageId
                    : message.id === botId ? -saved.assistantMessageId : message.id
                  byId.set(id, { ...message, id })
                }
                return [...byId.values()]
              })
            }
          }
        } catch (saveError) {
          console.error('[온밤] 대화 기록 저장 실패', saveError)
          if (version === sessionVersion.current) {
            setMessages((previous) => previous.map((message) =>
              message.id === userId ? { ...message, emotion: `${message.emotion ?? ''} · 기록 저장 실패` } : message,
            ))
          }
        }
        return result
      } catch (error) {
        if (version === sessionVersion.current) {
          setMessages((previous) => previous.map((message) => {
            if (message.id === userId) return { ...message, emotion: '챗봇 요청에 실패했습니다.' }
            if (message.id === botId) return { ...message, text: '답변을 불러오지 못했어요.' }
            return message
          }))
        }
        throw error
      }
    }
    const request = pendingReply.current.then(run, run)
    pendingReply.current = request.then(() => undefined, () => undefined)
    return request
  }, [])

  /**
   * [12/2 추가] 서버에 "사용자가 대화를 끝냄(USER_END)"을 알림
   * - 답장을 받아 저장하는 중이면 그 저장이 끝난 뒤에 부름 (pendingReply 기다리기)
   *   → 마지막 말까지 끝난 대화에 들어가고, 다음 말부터 새 대화방에 저장됨
   * - 화면은 기다리지 않고 바로 닫힘 (서버가 AI 요약을 받느라 몇 초 걸려서 뒤에서 처리)
   * - 실패해도 화면에는 알리지 않음 (서버가 33분 뒤 자동 종료로 다시 처리)
   */
  const endChatOnServer = useCallback(() => {
    void pendingReply.current
      .then(() => endChat())
      .catch((error) => console.error('[온밤] 대화 종료 저장 실패', error))
  }, [])

  /** [12/2 추가] 대화창 닫기 (끌어내리기 · 바깥 누르기, 텍스트·음성 공통) = 사용자 종료 */
  const closeChat = useCallback(() => {
    setOfferRestMode(false)
    setSkipEntrance(false)
    endChatOnServer()
    onChange(null)
  }, [endChatOnServer, onChange])

  const switchChatMode = (nextMode: Exclude<ChatMode, null>) => {
    const layer = layerRef.current
    const root = document.documentElement
    if (root.classList.contains('chat-transition-active')) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!layer || !document.startViewTransition || reducedMotion) {
      setSkipEntrance(reducedMotion)
      onChange(nextMode)
      return
    }

    root.classList.add('chat-transition-active')
    layer.dataset.chatTransitionActive = ''
    const transition = document.startViewTransition(() => {
      flushSync(() => {
        setSkipEntrance(true)
        onChange(nextMode)
      })
    })
    const cleanup = () => {
      delete layer.dataset.chatTransitionActive
      root.classList.remove('chat-transition-active')
    }
    void transition.finished.then(cleanup, cleanup)
  }

  const openRestMode = useCallback(() => {
    transitionPage('fade-in', (coverPreviousPage) => {
      endChatOnServer()
      navigate(ROUTES.SLEEP_MODE, { state: { fromChat: true, coverPreviousPage } })
    })
  }, [endChatOnServer, navigate])

  const resetChat = useCallback(() => {
    endChatOnServer() // [12/2 추가] "새 채팅" = 사용자 종료 (지금 대화를 서버에서도 끝냄)
    sessionVersion.current++
    history.current = []
    speechStyle.current = null
    restState.current = { scores: [], offerShown: false }
    setOfferRestMode(false)
    setMessages([])
    setStartedAt(new Date())
  }, [endChatOnServer])

  if (!mode) return null

  return (
    <div ref={layerRef}>
      {mode === 'voice' ? (
        <VoiceChatSheet
          key="voice"
          bamtoriId={bamtoriId}
          nickname={nickname}
          onClose={closeChat}
          skipEntrance={skipEntrance}
          onSwitchToText={() => switchChatMode('text')}
          onSleepMode={openRestMode}
          offerRestMode={offerRestMode}
          onPickBamtori={() => setPicking(true)}
          onSendMessage={sendMessage}
        />
      ) : (
        <TextChatSheet
          key="text"
          bamtoriId={bamtoriId}
          nickname={nickname}
          onClose={closeChat}
          skipEntrance={skipEntrance}
          onSwitchToVoice={() => switchChatMode('voice')}
          onSleepMode={offerRestMode ? openRestMode : undefined}
          onPickBamtori={() => setPicking(true)}
          messages={messages}
          startedAt={startedAt}
          onSendMessage={sendMessage}
          onResetChat={resetChat}
          hasMoreHistory={hasMoreHistory}
          loadingHistory={loadingHistory}
          historyError={historyError}
          onLoadOlder={() => loadOlderMessages(historyCursor.current === null)}
        />
      )}

      {picking && (
        <BamtoriSheet
          value={bamtoriId}
          onClose={() => setPicking(false)}
          onSave={(id) => {
            setBamtori(id)
            syncSettings() // 서버 설정의 밤토리도 바꿈 (PATCH /settings)
            setPicking(false)
          }}
        />
      )}
    </div>
  )
}
