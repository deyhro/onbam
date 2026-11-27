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
import { useCallback, useRef, useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import { KeyboardIcon, MicIcon, MicOffIcon, MoonIcon } from '../../../components/common/icons'
import { BAMTORI_BY_ID, type BamtoriId } from '../../../constants/bamtori'
import { analyzeEmotion } from '../emotionApi'
import { useVoiceRecognition, type VoiceStatus } from '../useVoiceRecognition'
import styles from './VoiceChatSheet.module.css'

const statusText: Record<VoiceStatus, string> = {
  starting: '마이크를 준비하고 있어요',
  listening: '듣고 있어요. 편하게 말해 주세요',
  speaking: '말씀을 듣고 있어요',
  transcribing: '말씀을 글로 바꾸고 있어요',
  muted: '음소거 중이에요. 마이크를 누르면 다시 들어요',
  error: '마이크 또는 음성 인식에 문제가 생겼어요',
}

type Props = {
  bamtoriId: BamtoriId
  nickname: string
  onClose?: () => void
  onSwitchToText?: () => void
  onSleepMode?: () => void
  onPickBamtori?: () => void
}

export default function VoiceChatSheet({ bamtoriId, nickname, onClose, onSwitchToText, onSleepMode, onPickBamtori }: Props) {
  const bamtori = BAMTORI_BY_ID[bamtoriId]
  const [muted, setMuted] = useState(false)
  const [currentLine, setCurrentLine] = useState<{ speaker: 'bot' | 'user'; text: string } | null>(null)
  const [emotionResult, setEmotionResult] = useState('')
  const transcriptId = useRef(0)
  const displayLine = currentLine ?? { speaker: 'bot', text: `${nickname}, 오늘 하루는 어땠어?\n천천히 이야기해 줘.` }
  const onTranscript = useCallback((text: string) => {
    const id = ++transcriptId.current
    setCurrentLine({ speaker: 'user', text })
    setEmotionResult('감정 분석 중…')
    void analyzeEmotion(text).then((result) => {
      if (transcriptId.current === id) setEmotionResult(`감정: ${result.emotions.join(', ')} · 각성도 ${result.arousal_score}/100`)
    }).catch(() => {
      if (transcriptId.current === id) setEmotionResult('감정 분석에 실패했습니다.')
    })
  }, [])
  const { status, error, retry } = useVoiceRecognition(muted, onTranscript)

  return (
    <BottomSheet label={`${bamtori.name}와 음성 대화`} height={325} onClose={onClose} className={styles.sheet}>
      <span className={styles.listening} aria-live="polite">
        {statusText[status]}
      </span>

      <button type="button" aria-label={`${bamtori.name}, 밤토리 바꾸기`} className={styles.tory} onClick={onPickBamtori}>
        <img src={bamtori.image} alt="" />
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

      <div className={styles.controls}>
        <button type="button" aria-label="수면모드로 전환" className={`${styles.side} ${styles.sleep}`} onClick={onSleepMode}>
          <MoonIcon size={22} />
        </button>
        <button
          type="button"
          aria-label={muted ? '음소거 해제' : '음소거'}
          aria-pressed={muted}
          className={`${styles.mic} ${status !== 'listening' && status !== 'speaking' ? styles.muted : ''}`}
          onClick={() => {
            if (muted) retry()
            setMuted((m) => !m)
          }}
        >
          {muted ? <MicOffIcon size={30} /> : <MicIcon size={30} />}
        </button>
        <button type="button" aria-label="텍스트로 대화하기" className={`${styles.side} ${styles.keyboard}`} onClick={onSwitchToText}>
          <KeyboardIcon />
        </button>
      </div>
    </BottomSheet>
  )
}
