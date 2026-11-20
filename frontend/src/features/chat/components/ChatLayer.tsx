/**
 * [features/chat/components/ChatLayer.tsx] 지금 화면 위에 띄우는 챗봇 시트 묶음
 * - 메인 홈 / 마이페이지 등 어떤 화면에서든 이 컴포넌트만 넣으면 그 화면을 뒷배경으로 둔 채 대화 시트가 올라옴
 * - mode: 'voice' (음성 대화) | 'text' (텍스트 대화) | null (닫힘)
 * - 음성 ↔ 텍스트 전환, 밤토리 선택 팝업, 수면모드 전환을 여기서 처리
 * - 부모 요소가 position: relative 여야 함 (.screen 클래스가 이미 relative)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../../constants/routes'
import { setBamtori, useBamtori } from '../../../store/bamtori'
import { useNickname } from '../../../store/nickname'
import BamtoriSheet from '../../onboarding/components/BamtoriSheet'
import { syncSettings } from '../../settings/api'
import TextChatSheet from './TextChatSheet'
import VoiceChatSheet from './VoiceChatSheet'

export type ChatMode = 'voice' | 'text' | null

type Props = {
  mode: ChatMode
  onChange: (mode: ChatMode) => void
}

export default function ChatLayer({ mode, onChange }: Props) {
  const navigate = useNavigate()
  const bamtoriId = useBamtori() // 사용자가 고른 밤토리 (store/bamtori)
  const [picking, setPicking] = useState(false)
  const nickname = useNickname()

  if (!mode) return null

  return (
    <>
      {mode === 'voice' ? (
        <VoiceChatSheet
          key="voice"
          bamtoriId={bamtoriId}
          nickname={nickname}
          onClose={() => onChange(null)}
          onSwitchToText={() => onChange('text')}
          onSleepMode={() => navigate(ROUTES.SLEEP_MODE)}
          onPickBamtori={() => setPicking(true)}
        />
      ) : (
        <TextChatSheet
          key="text"
          bamtoriId={bamtoriId}
          nickname={nickname}
          onClose={() => onChange(null)}
          onSwitchToVoice={() => onChange('voice')}
          onPickBamtori={() => setPicking(true)}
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
    </>
  )
}
