/**
 * [features/chat/components/VoiceChatSheet.tsx] 음성 대화 바텀시트 (½ 높이)
 * - 디자인 시트 "app 5 · 챗봇 – 음성 대화" 의 시트 부분
 * - 지금 보고 있는 화면 위로 올라옴 (ChatLayer 가 띄움)
 * - 가운데 마이크 버튼: 누르면 음소거 / 다시 누르면 듣기 (듣는 중에만 파동 효과)
 * - 마이크 왼쪽 달 버튼 → onSleepMode (수면모드), 오른쪽 키보드 버튼 → onSwitchToText (텍스트 대화)
 * - 밤토리 이미지를 누르면 onPickBamtori (밤토리 선택 팝업)
 * - 뒤 배경 누르기 / 상단 터치 바를 끌어내리기 → onClose
 * - 음성 시트가 열려 있는 동안 VAD가 발화를 감지하고 AI 서버에서 STT를 수행
 */
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import { KeyboardIcon, MicIcon, MicOffIcon, MoonIcon } from '../../../components/common/icons'
import { BAMTORI_BY_ID, type BamtoriId } from '../../../constants/bamtori'
import type { SendChatMessage } from '../chatMessages'
import { createChatSpeech } from '../chatSpeechApi'
import { useVoiceRecognition, type VoiceStatus } from '../useVoiceRecognition'
import styles from './VoiceChatSheet.module.css'

const statusText: Record<VoiceStatus, string> = {
  starting: '마이크를 준비하고 있어요.',
  listening: '듣고 있어요. 편하게 말해 주세요.',
  speaking: '말씀을 듣고 있어요.',
  transcribing: '말씀을 글로 바꾸고 있어요.',
  responding: '밤토리가 답변을 준비하고 있어요.',
  muted: '음소거 중이에요. 마이크를 누르면 다시 들어요.',
  error: '마이크 또는 음성 인식에 문제가 생겼어요.',
}

const confirmRestPattern = /^(?:(?:네|넵|예|응|그래|좋아|좋아요|알겠어|알겠습니다)\s*)?(?:휴식\s*모드(?:를)?\s*)?(?:켜\s*(?:줘|주세요|자)|(?:시작해|그렇게\s*해)\s*(?:줘|주세요)|시작하자|들어가\s*(?:자|줘|주세요))$|^(?:네|넵|예|응|그래|좋아|좋아요|알겠어|알겠습니다)$/u

type Props = {
  bamtoriId: BamtoriId
  nickname: string
  onClose?: () => void
  skipEntrance?: boolean
  onSwitchToText?: () => void
  onSleepMode?: () => void
  offerRestMode?: boolean
  onPickBamtori?: () => void
  onSendMessage: SendChatMessage
}

export default function VoiceChatSheet({ bamtoriId, nickname, onClose, skipEntrance, onSwitchToText, onSleepMode, offerRestMode, onPickBamtori, onSendMessage }: Props) {
  const bamtori = BAMTORI_BY_ID[bamtoriId]
  const [muted, setMuted] = useState(false)
  const [currentLine, setCurrentLine] = useState<{ speaker: 'bot' | 'user'; text: string } | null>(null)
  const [emotionResult, setEmotionResult] = useState('')
  const [suspended, setSuspended] = useState(false)
  const [playing, setPlaying] = useState(false)
  const replyFrame = useRef<number | null>(null)
  const speechAbort = useRef<AbortController | null>(null)
  const speechAudio = useRef<HTMLAudioElement | null>(null)
  const awaitingRestConfirmation = useRef(false)
  const voiceActive = useRef(false)
  useLayoutEffect(() => {
    voiceActive.current = true
    return () => {
      voiceActive.current = false
      if (replyFrame.current !== null) cancelAnimationFrame(replyFrame.current)
      replyFrame.current = null
      speechAbort.current?.abort()
      speechAudio.current?.pause()
    }
  }, [])
  const displayLine = currentLine ?? { speaker: 'bot', text: `${nickname}, 오늘 하루는 어땠어?\n천천히 이야기해 줘.` }
  const onTranscript = useCallback(async (text: string) => {
    if (!voiceActive.current) return
    const wasAwaitingConfirmation = awaitingRestConfirmation.current
    awaitingRestConfirmation.current = false
    const confirmation = text.replace(/[,.!?…，。！？]+/gu, ' ').replace(/\s+/gu, ' ').trim()
    if (wasAwaitingConfirmation && onSleepMode && confirmRestPattern.test(confirmation)) {
      setSuspended(true)
      onSleepMode()
      return
    }
    setSuspended(true)
    if (replyFrame.current !== null) cancelAnimationFrame(replyFrame.current)
    replyFrame.current = null
    setCurrentLine({ speaker: 'user', text })
    setEmotionResult('감정 분석 중…')
    try {
      let streamedReply = ''
      let visibleCharacters = 0
      let finalReply: string | null = null
      const revealReply = () => {
        const characters = Array.from(streamedReply)
        visibleCharacters = Math.min(visibleCharacters + 2, characters.length)
        setCurrentLine({ speaker: 'bot', text: characters.slice(0, visibleCharacters).join('') })
        if (visibleCharacters < characters.length) {
          replyFrame.current = requestAnimationFrame(revealReply)
        } else {
          replyFrame.current = null
          if (finalReply !== null) setCurrentLine({ speaker: 'bot', text: finalReply })
        }
      }
      const result = await onSendMessage(text, bamtoriId, (piece) => {
        if (!voiceActive.current) return
        streamedReply += piece
        if (replyFrame.current === null) replyFrame.current = requestAnimationFrame(revealReply)
      }, 'VOICE')
      if (!voiceActive.current) return
      finalReply = result.reply
      awaitingRestConfirmation.current = Boolean(
        onSleepMode && result.rest_confirmation_requested,
      )
      if (!streamedReply) {
        streamedReply = result.reply
        replyFrame.current = requestAnimationFrame(revealReply)
      } else if (replyFrame.current === null) {
        setCurrentLine({ speaker: 'bot', text: result.reply })
      }
      const emotion = result.emotion_analysis
      console.log('[온밤] 음성 감정분석 결과', { text, ...emotion })
      console.log('[온밤] 챗봇 응답', result)
      const stability = typeof emotion.sleep_stability_score === 'number'
        ? ` · 수면 준비 안정도 ${emotion.sleep_stability_score}/100` : ''
      setEmotionResult(`감정: ${emotion.major_emotions.join(', ')} · 각성도 ${emotion.arousal_score}/100${stability}`)
      const controller = new AbortController()
      speechAbort.current = controller
      try {
        const blob = await createChatSpeech(result.reply, bamtoriId, controller.signal)
        if (controller.signal.aborted) return
        const url = URL.createObjectURL(blob)
        const audio = new Audio(url)
        speechAudio.current = audio
        try {
          setPlaying(true)
          await new Promise<void>((resolve, reject) => {
            audio.onended = () => resolve()
            audio.onpause = () => resolve()
            audio.onerror = () => reject(new Error('음성 재생에 실패했어요.'))
            void audio.play().catch(reject)
          })
        } finally {
          audio.pause()
          setPlaying(false)
          URL.revokeObjectURL(url)
          if (speechAudio.current === audio) speechAudio.current = null
        }
      } catch (speechError) {
        if (!controller.signal.aborted) {
          console.error('[온밤] 음성 재생 실패', speechError)
          setEmotionResult((previous) => `${previous} · 음성 재생에 실패했어요.`)
        }
      } finally {
        if (speechAbort.current === controller) speechAbort.current = null
      }
    } catch (error) {
      if (!voiceActive.current) return
      console.error('[온밤] 음성 챗봇 요청 실패', { text, error })
      setEmotionResult('챗봇 응답에 실패했습니다.')
    } finally {
      if (voiceActive.current) setSuspended(false)
    }
  }, [bamtoriId, onSendMessage, onSleepMode])
  const { status, error, retry } = useVoiceRecognition(muted, onTranscript, suspended)

  return (
    <BottomSheet label={`${bamtori.name}와 음성 대화`} height={325} showCloseButton onClose={onClose} skipEntrance={skipEntrance} className={`${styles.sheet} chat-transition-sheet`}>
      <span className={styles.listening} aria-live="polite">
        {playing ? '밤토리가 말하고 있어요.' : statusText[status]}
      </span>

      <button type="button" aria-label={`${bamtori.name}, 밤토리 바꾸기`} className={styles.tory} onClick={onPickBamtori}>
        <img src={bamtori.image} alt="" data-chat-transition="avatar" />
      </button>

      <p aria-live="polite" className={styles.line}>
        {displayLine.speaker === 'user' && <strong className={styles.speaker}>나: </strong>}
        {displayLine.text}
      </p>

      {emotionResult && <p aria-live="polite" className={styles.emotionResult}>{emotionResult}</p>}

      {error && !muted && (
        <button type="button" className={styles.retry} onClick={retry}>
          다시 시도하기
        </button>
      )}

      {offerRestMode && onSleepMode && (
        <button type="button" className={styles.retry} onClick={onSleepMode}>휴식 모드 켜기</button>
      )}
      <div className={styles.controls}>
        <button type="button" aria-label="수면모드로 전환" className={`${styles.side} ${styles.sleep}`} onClick={onSleepMode}>
          <MoonIcon size={22} />
        </button>
        <button
          type="button"
          aria-label={muted ? '음소거 해제' : '음소거'}
          aria-pressed={muted}
          data-chat-transition="microphone"
          className={`${styles.mic} ${status !== 'listening' && status !== 'speaking' ? styles.muted : ''}`}
          onClick={() => {
            if (muted) retry()
            setMuted((m) => !m)
          }}
        >
          {muted ? <MicOffIcon size={30} /> : <MicIcon size={30} />}
        </button>
        <button type="button" aria-label="텍스트로 대화하기" className={`${styles.side} ${styles.keyboard}`} data-chat-transition="composer" onClick={onSwitchToText}>
          <KeyboardIcon />
        </button>
      </div>
    </BottomSheet>
  )
}
