/**
 * [pages/chat] 6. 챗봇 – 음성 대화 화면 (/voicechat)
 * - 디자인 시트 "app 5 · 챗봇 – 음성 대화" 기준. 시트 내용은 features/chat/components/VoiceChatSheet
 * - 메인 홈을 뒷배경으로 음성 대화 시트를 띄움 (ChatRoutePage)
 */
import ChatRoutePage from './ChatRoutePage'

export default function VoiceChatPage() {
  return <ChatRoutePage initial="voice" />
}
