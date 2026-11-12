/**
 * [pages/chat] 7. 챗봇 – 텍스트 대화 화면 (/textchat)
 * - 디자인 시트 "app 5-1 · 챗봇 – 텍스트 대화" 기준. 시트 내용은 features/chat/components/TextChatSheet
 * - 메인 홈을 뒷배경으로 텍스트 대화 시트를 띄움 (ChatRoutePage)
 */
import ChatRoutePage from './ChatRoutePage'

export default function TextChatPage() {
  return <ChatRoutePage initial="text" />
}
