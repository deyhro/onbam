/**
 * [pages/chat] 6. 챗봇 – 음성 대화 화면 (½ 바텀시트)
 * - 디자인 시트 "app 5 · 챗봇 – 음성 대화" 기준
 * - 마이페이지 위로 시트가 올라오고, 밤토리가 말을 걸어줌
 * - 가운데 마이크 버튼(듣는 중 파동 효과), 오른쪽 키보드 버튼 → 텍스트 대화로 전환
 * - TODO: 음성 인식/재생은 native/ 와 features/chat 에 연결
 */
import BottomSheet from '../../components/common/BottomSheet'
import { KeyboardIcon, MicIcon } from '../../components/common/icons'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import EmotionReportPage from '../my/EmotionReportPage'
import styles from './Chat.module.css'

type Props = {
  onSwitchToText?: () => void
}

export default function VoiceChatPage({ onSwitchToText }: Props) {
  const bamtori = BAMTORI_BY_ID.dan // TODO: 사용자가 고른 밤토리 (store)
  const nickname = '몽글이'

  return (
    <div className="screen">
      <div className={styles.behind} aria-hidden="true">
        <EmotionReportPage />
      </div>

      <BottomSheet label={`${bamtori.name}와 음성 대화`} height={325} className={styles.voiceSheet}>
        <span className={styles.listening}>듣고 있어요. 편하게 말해 주세요</span>

        <div className={styles.voiceTory}>
          <img src={bamtori.image} alt={bamtori.name} />
        </div>

        <p aria-live="polite" className={styles.voiceLine}>
          {nickname}, 오늘 하루는 어땠어?
          <br />
          천천히 이야기해 줘.
        </p>

        <div className={styles.voiceControls}>
          <button type="button" aria-label="말하기 중지" aria-pressed="true" className={styles.mic}>
            <MicIcon size={30} />
          </button>
          <button type="button" aria-label="텍스트로 대화하기" className={styles.keyboard} onClick={onSwitchToText}>
            <KeyboardIcon />
          </button>
        </div>
      </BottomSheet>
    </div>
  )
}
