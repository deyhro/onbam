/**
 * [app/App.tsx] 최상위 컴포넌트
 * - 앱 전체를 감싸는 루트 컴포넌트
 * - 전역 Provider(상태관리, 라우터 등)를 이곳에서 연결
 * - 현재는 Vite 기본 화면 (추후 router.tsx 연결 예정)
 */
import './App.css'

import {
  BrowserRouter,
  Routes,
  Route,
  Link,
} from 'react-router-dom'

import SplashPage from '../pages/splash/SplashPage'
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

import SttTestPage from '../pages/stt/SttTestPage'

const pages = [
  {
    name: '스플래쉬 페이지',
    path: '/splash',
  },
  {
    name: '아침 활동 추천 페이지',
    path: '/morning',
  },
  {
    name: '감정 리포트 페이지',
    path: '/emotion_report',
  },
  {
    name: '설정페이지',
    path: '/settings',
  },
  {
    name: '수면만족도 페이지',
    path: '/sleepsatisfaction',
  },
  {
    name: '밤토리 선택 페이지',
    path: '/bamtoriselect',
  },
  {
    name: '취침/기상 시간 설정 페이지',
    path: '/sleeptime',
  },
  {
    name: '닉네임 페이지',
    path: '/nickname',
  },
  {
    name: '가이드 페이지',
    path: '/guide',
  },
  {
    name: '휴식 모드',
    path: '/sleepmode',
  },
  {
    name: '수면만족도 페이지',
    path: '/sleeprating',
  },
  {
    name: '기상 알람 페이지',
    path: '/wakeupalarm',
  },
  {
    name: 'STT 테스트 페이지',
    path: '/stttest',
  },
]


function PageList() {
  return (
    <div style={{ padding: '30px' }}>
      <h1>ONBAM 페이지 목록</h1>
      <p>확인할 페이지를 선택하세요.</p>

      <ul>
        {pages.map((page) => (
          <li key={page.path}>
            <Link to={page.path}>
              {page.name}
            </Link>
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
        <Route path="/" element={<PageList />} />

        <Route path="/splash" element={<SplashPage />} />
        <Route path="/morning" element={<MorningActivityPage />} />
        <Route path="/emotion_report" element={<EmotionReportPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/sleepsatisfaction" element={<SleepSatisfactionPage />} />
        <Route path="/bamtoriselect" element={<BamtoriSelectPage />} />
        <Route path="/guide" element={<GuidePage />} />
        <Route path="/nickname" element={<NicknamePage />} />
        <Route path="/sleeptime" element={<SleepTimePage />} />
        <Route path="/sleepmode" element={<SleepModePage />} />
        <Route path="/sleeprating" element={<SleepRatingSheetPage />} />
        <Route path="/wakeupalarm" element={<WakeAlarmPage />} />

        <Route path="/stttest" element={<SttTestPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
