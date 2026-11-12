/**
 * [pages/chat/ChatRoutePage.tsx] 챗봇 화면을 주소로 바로 열 때 쓰는 공통 화면
 * - 실제 앱에서는 메인 홈/마이페이지 위에 ChatLayer 로 시트만 띄움 (그 화면이 뒷배경으로 그대로 남음)
 * - /voicechat, /textchat 주소로 바로 들어오면 메인 홈을 뒷배경으로 두고 시트를 띄움
 * - 시트를 닫으면 이전 화면으로
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ChatLayer, { type ChatMode } from '../../features/chat/components/ChatLayer'
import HomePage from '../home/HomePage'
import styles from './Chat.module.css'

export default function ChatRoutePage({ initial }: { initial: Exclude<ChatMode, null> }) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<ChatMode>(initial)

  return (
    <div className="screen">
      <div className={styles.behind} aria-hidden="true">
        <HomePage />
      </div>
      <ChatLayer
        mode={mode}
        onChange={(next) => {
          if (next) setMode(next)
          else navigate(-1)
        }}
      />
    </div>
  )
}
