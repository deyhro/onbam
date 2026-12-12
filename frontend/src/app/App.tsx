/**
 * [app/App.tsx] 최상위 컴포넌트
 * - 앱 전체를 감싸는 루트 컴포넌트
 * - react-router 로 주소(경로)마다 화면을 연결 (경로 문자열은 constants/routes.ts)
 * - '/' 에서 기존 스플래시로 이동. 개발용 페이지 목록은 '/dev/pages' 에서 접근
 * - 안드로이드 뒤로가기 버튼: 팝업 닫기 → 이전 화면 (시작 화면에서는 앱 종료). native/backButton.ts
 * - 취침 30분 전이면 어느 화면에 있든 취침 전 루틴 화면을 띄움 (features/routine/BedtimeRoutineWatcher)
 * - 취침 30분 전 상태바 알림 예약·알림 누르면 이동 (features/routine/BedtimeNotification, 휴대폰 앱에서만)
 * - 기상 알람 예약, 알람이 울리면 기상 알람 화면으로 (features/sleep/WakeAlarmSync, 휴대폰 앱에서만)
 * - 실제 앱 흐름: 로그인 → 설문 4단계 → 메인 홈 → 각 화면 (버튼으로 이동)
 */
import './App.css'

import { useEffect } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'

import { trySync } from '../api/client'
import { ROUTES } from '../constants/routes'
import BedtimeNotification from '../features/routine/BedtimeNotification'
import BedtimeRoutineWatcher from '../features/routine/BedtimeRoutineWatcher'
import { getSettings } from '../features/settings/api'
import WakeAlarmSync from '../features/sleep/WakeAlarmSync'
import { useAndroidBackButton } from '../native'
import LoginPage from '../pages/auth/LoginPage'
import ConsentPage from '../pages/auth/ConsentPage'
import TextChatPage from '../pages/chat/TextChatPage'
import VoiceChatPage from '../pages/chat/VoiceChatPage'
import HomePage from '../pages/home/HomePage'
import EmotionReportPage from '../pages/my/EmotionReportPage'
import SettingsPage from '../pages/my/SettingsPage'
import AccountWithdrawalPage from '../pages/my/AccountWithdrawalPage'
import BamtoriSelectPage from '../pages/onboarding/BamtoriSelectPage'
import GuidePage from '../pages/onboarding/GuidePage'
import NicknamePage from '../pages/onboarding/NicknamePage'
import SleepTimePage from '../pages/onboarding/SleepTimePage'
import SleepModePage from '../pages/sleep/SleepModePage'
import SleepRatingSheetPage from '../pages/sleep/SleepRatingSheetPage'
import WakeAlarmPage from '../pages/sleep/WakeAlarmPage'
import BedRoutinePage from '../pages/routine/BedRoutinePage'
import WakeRoutinePage from '../pages/routine/WakeRoutinePage'
import SplashPage from '../pages/splash/SplashPage'

// 개발용 페이지 목록에 보이는 화면들 (위에서부터 실제 앱 흐름 순서)
const pages = [
  { name: '스플래쉬 페이지', path: ROUTES.SPLASH },
  { name: '로그인 페이지', path: ROUTES.LOGIN },
  { name: '사용자 동의 페이지', path: ROUTES.CONSENT },
  { name: '밤토리 선택 페이지', path: ROUTES.BAMTORI_SELECT },
  { name: '취침/기상 시간 설정 페이지', path: ROUTES.SLEEP_TIME },
  { name: '닉네임 페이지', path: ROUTES.NICKNAME },
  { name: '가이드 페이지', path: ROUTES.GUIDE },
  { name: '메인 홈 페이지', path: ROUTES.HOME },
  { name: '음성 대화 페이지', path: ROUTES.VOICE_CHAT },
  { name: '텍스트 대화 페이지', path: ROUTES.TEXT_CHAT },
  { name: '휴식 모드', path: ROUTES.SLEEP_MODE },
  { name: '마이페이지 (감정 + 수면만족도 리포트)', path: ROUTES.EMOTION_REPORT },
  { name: '설정페이지', path: ROUTES.SETTINGS },
  { name: '기상 알람 페이지', path: ROUTES.WAKE_ALARM },
  { name: '수면만족도 조사 (40% 시트)', path: ROUTES.SLEEP_RATING },
  { name: '취침 루틴 페이지', path: ROUTES.ROUTINE_BED },
  { name: '기상 루틴 페이지', path: ROUTES.ROUTINE_WAKE },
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

/** 안드로이드 뒤로가기 버튼을 앱 안의 뒤로가기로 연결 (라우터 안에서만 동작하므로 컴포넌트로 둠) */
function AndroidBackButton() {
  useAndroidBackButton()
  return null
}

function App() {
  useEffect(() => {
    // 직접 주소를 열거나 새로고침하면 스플래시의 서버 조회를 거치지 않는다.
    const { pathname } = window.location
    if (pathname === '/' || pathname === ROUTES.SPLASH || pathname === ROUTES.LOGIN || pathname === ROUTES.SETTINGS) return
    void trySync(getSettings)
  }, [])

  return (
    <BrowserRouter>
      <AndroidBackButton />
      <BedtimeRoutineWatcher />
      <BedtimeNotification />
      <WakeAlarmSync />
      <Routes>
        <Route path="/" element={<Navigate to={ROUTES.SPLASH} replace />} />
        <Route path={ROUTES.PAGE_LIST} element={<PageList />} />

        <Route path={ROUTES.SPLASH} element={<SplashPage />} />
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.CONSENT} element={<ConsentPage />} />
        <Route path={ROUTES.BAMTORI_SELECT} element={<BamtoriSelectPage />} />
        <Route path={ROUTES.SLEEP_TIME} element={<SleepTimePage />} />
        <Route path={ROUTES.NICKNAME} element={<NicknamePage />} />
        <Route path={ROUTES.GUIDE} element={<GuidePage />} />
        <Route path={ROUTES.HOME} element={<HomePage />} />
        <Route path={ROUTES.VOICE_CHAT} element={<VoiceChatPage />} />
        <Route path={ROUTES.TEXT_CHAT} element={<TextChatPage />} />
        <Route path={ROUTES.SLEEP_MODE} element={<SleepModePage />} />
        <Route path={ROUTES.EMOTION_REPORT} element={<EmotionReportPage />} />
        <Route path={ROUTES.SLEEP_SATISFACTION} element={<EmotionReportPage />} />
        <Route path={ROUTES.SETTINGS} element={<SettingsPage />} />
        <Route path={ROUTES.ACCOUNT_WITHDRAWAL} element={<AccountWithdrawalPage key="guide" />} />
        <Route path={ROUTES.ACCOUNT_WITHDRAWAL_CONFIRM} element={<AccountWithdrawalPage key="confirm" confirm />} />
        <Route path={ROUTES.WAKE_ALARM} element={<WakeAlarmPage />} />
        <Route path={ROUTES.SLEEP_RATING} element={<SleepRatingSheetPage />} />
        <Route path={ROUTES.ROUTINE_BED} element={<BedRoutinePage />} />
        <Route path={ROUTES.ROUTINE_WAKE} element={<WakeRoutinePage />} />

      </Routes>
    </BrowserRouter>
  )
}

export default App
