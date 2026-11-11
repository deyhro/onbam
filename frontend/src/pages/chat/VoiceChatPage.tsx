/**
 * [pages/chat] 6. 챗봇 – 음성 대화 화면 (½ 바텀시트)
 * - 디자인 시트 "app 5 · 챗봇 – 음성 대화" 기준
 * - 마이페이지(감정 리포트) 위로 음성 대화 시트(VoiceChatSheet)가 올라온 화면
 * - 텍스트 대화의 마이크 버튼으로 오는 화면. 뒤 배경을 누르면 이전 화면으로
 * - 키보드 버튼 → 텍스트 대화
 * - 메인 홈/마이페이지에서는 이 화면으로 이동하지 않고, 그 화면 위에 시트만 띄움
 */
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import VoiceChatSheet from '../../features/chat/components/VoiceChatSheet'
import EmotionReportPage from '../my/EmotionReportPage'
import styles from './Chat.module.css'

export default function VoiceChatPage() {
  const navigate = useNavigate()

  return (
    <div className="screen">
      <div className={styles.behind} aria-hidden="true">
        <EmotionReportPage showChatButton={false} />
      </div>
      <VoiceChatSheet onClose={() => navigate(-1)} onSwitchToText={() => navigate(ROUTES.TEXT_CHAT, { replace: true })} />
    </div>
  )
}
