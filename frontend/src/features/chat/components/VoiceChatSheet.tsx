/**
 * [features/chat/components/VoiceChatSheet.tsx] 음성 대화 바텀시트 (½ 높이)
 * - 디자인 시트 "app 5 · 챗봇 – 음성 대화" 의 시트 부분
 * - 지금 보고 있는 화면 위로 올라옴 (메인 홈 '말로 하기', 마이페이지 채팅 버튼)
 * - 가운데 마이크 버튼(듣는 중 파동 효과), 오른쪽 키보드 버튼 → onSwitchToText (텍스트 대화)
 * - onClose 를 넘기면 뒤 배경을 눌렀을 때 닫힘
 * - TODO: 음성 인식/재생은 features/chat 과 STT 기능(pages/stt)에 연결
 */
import BottomSheet from '../../../components/common/BottomSheet'
import { KeyboardIcon, MicIcon } from '../../../components/common/icons'
import { BAMTORI_BY_ID } from '../../../constants/bamtori'
import styles from './VoiceChatSheet.module.css'

type Props = {
  onClose?: () => void
  onSwitchToText?: () => void
}

export default function VoiceChatSheet({ onClose, onSwitchToText }: Props) {
  const bamtori = BAMTORI_BY_ID.dan // TODO: 사용자가 고른 밤토리 (store)
  const nickname = '몽글이'

  return (
    <BottomSheet label={`${bamtori.name}와 음성 대화`} height={325} onClose={onClose} className={styles.sheet}>
      <span className={styles.listening}>듣고 있어요. 편하게 말해 주세요</span>

      <div className={styles.tory}>
        <img src={bamtori.image} alt={bamtori.name} />
      </div>

      <p aria-live="polite" className={styles.line}>
        {nickname}, 오늘 하루는 어땠어?
        <br />
        천천히 이야기해 줘.
      </p>

      <div className={styles.controls}>
        <button type="button" aria-label="말하기 중지" aria-pressed="true" className={styles.mic}>
          <MicIcon size={30} />
        </button>
        <button type="button" aria-label="텍스트로 대화하기" className={styles.keyboard} onClick={onSwitchToText}>
          <KeyboardIcon />
        </button>
      </div>
    </BottomSheet>
  )
}
