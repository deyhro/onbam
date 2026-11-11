/**
 * [app/App.tsx] 최상위 컴포넌트
 * - 앱 전체를 감싸는 루트 컴포넌트
 * - react-router 로 주소(경로)마다 화면을 연결 (경로 문자열은 constants/routes.ts)
 * - '/' 는 개발용 페이지 목록 (확인할 화면을 골라서 바로 이동)
 * - 실제 앱 흐름: 로그인 → 설문 4단계 → 메인 홈 → 각 화면 (버튼으로 이동)
 */
import './App.css'

import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'

import { ROUTES } from '../constants/routes'
import LoginPage from '../pages/auth/LoginPage'
import TextChatPage from '../pages/chat/TextChatPage'
import VoiceChatPage from '../pages/chat/VoiceChatPage'
import HomePage from '../pages/home/HomePage'
import MorningActivityPage from '../pages/morning/MorningActivityPage'
import EmotionReportPage from '../pages/my/EmotionReportPage'
import SettingsPage from '../pages/my/SettingsPage'
import SleepSatisfactionPage from '../pages/my/SleepSatisfactionPage'
import BamtoriSelectPage from '../pages/onboarding/BamtoriSelectPage'
import GuidePage from '../pages/onboarding/GuidePage'
import NicknamePage from '../pages/onboarding/NicknamePage'
import SleepTimePage from '../pages/onboarding/SleepTimePage'
import SleepModePage from '../pages/sleep/SleepModePage'
import SleepRatingSheetPage from '../pages/sleep/SleepRatingSheetPage'
import WakeAlarmPage from '../pages/sleep/WakeAlarmPage'
import SplashPage from '../pages/splash/SplashPage'
import SttTestPage from '../pages/stt/SttTestPage'

// 개발용 페이지 목록에 보이는 화면들 (위에서부터 실제 앱 흐름 순서)
const pages = [
  { name: '스플래쉬 페이지', path: ROUTES.SPLASH },
  { name: '로그인 페이지', path: ROUTES.LOGIN },
  { name: '밤토리 선택 페이지', path: ROUTES.BAMTORI_SELECT },
  { name: '취침/기상 시간 설정 페이지', path: ROUTES.SLEEP_TIME },
  { name: '닉네임 페이지', path: ROUTES.NICKNAME },
  { name: '가이드 페이지', path: ROUTES.GUIDE },
  { name: '메인 홈 페이지', path: ROUTES.HOME },
  { name: '음성 대화 페이지', path: ROUTES.VOICE_CHAT },
  { name: '텍스트 대화 페이지', path: ROUTES.TEXT_CHAT },
  { name: '휴식 모드', path: ROUTES.SLEEP_MODE },
  { name: '감정 리포트 페이지', path: ROUTES.EMOTION_REPORT },
  { name: '수면만족도 페이지', path: ROUTES.SLEEP_SATISFACTION },
  { name: '설정페이지', path: ROUTES.SETTINGS },
  { name: '기상 알람 페이지', path: ROUTES.WAKE_ALARM },
  { name: '수면만족도 조사 (40% 시트)', path: ROUTES.SLEEP_RATING },
  { name: '아침 활동 추천 페이지', path: ROUTES.MORNING },
  { name: 'STT 테스트 페이지', path: ROUTES.STT_TEST },
]

function PageList() {
  return (
    <div style={{ padding: '30px' }}>
      <h1>ONBAM 페이지 목록</h1>
      <p>확인할 페이지를 선택하세요.</p>

      <ul>
        {pages.map((page) => (
          <li key={page.path}>
            <Link to={page.path}>{page.name}</Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path={ROUTES.PAGE_LIST} element={<PageList />} />

        <Route path={ROUTES.SPLASH} element={<SplashPage />} />
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.BAMTORI_SELECT} element={<BamtoriSelectPage />} />
        <Route path={ROUTES.SLEEP_TIME} element={<SleepTimePage />} />
        <Route path={ROUTES.NICKNAME} element={<NicknamePage />} />
        <Route path={ROUTES.GUIDE} element={<GuidePage />} />
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route path={ROUTES.VOICE_CHAT} element={<VoiceChatPage />} />
        <Route path={ROUTES.TEXT_CHAT} element={<TextChatPage />} />
        <Route path={ROUTES.SLEEP_MODE} element={<SleepModePage />} />
        <Route path={ROUTES.EMOTION_REPORT} element={<EmotionReportPage />} />
        <Route path={ROUTES.SLEEP_SATISFACTION} element={<SleepSatisfactionPage />} />
        <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
        <Route path={ROUTES.WAKE_ALARM} element={<WakeAlarmPage />} />
        <Route path={ROUTES.SLEEP_RATING} element={<SleepRatingSheetPage />} />
        <Route path={ROUTES.MORNING} element={<MorningActivityPage />} />

        <Route path={ROUTES.STT_TEST} element={<SttTestPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
