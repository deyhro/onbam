/**
 * [constants/routes.ts] 라우트 경로 상수
 * - 화면 경로 문자열을 한 곳에서 관리 (오타 방지, 경로 변경 시 한 곳만 수정)
 * - app/App.tsx 의 <Route> 와 페이지 이동(navigate) 시 이 상수를 사용
 * - 개발용 페이지 목록은 /dev/pages, 앱 화면 주소는 기존 경로 유지
 */
export const ROUTES = {
  PAGE_LIST: '/dev/pages', // 개발용 페이지 목록
  SPLASH: '/splash',
  LOGIN: '/login',
  CONSENT: '/consent',
  BAMTORI_SELECT: '/bamtoriselect',
  SLEEP_TIME: '/sleeptime',
  NICKNAME: '/nickname',
  GUIDE: '/guide',
  HOME: '/home',
  VOICE_CHAT: '/voicechat',
  TEXT_CHAT: '/textchat',
  SLEEP_MODE: '/sleepmode',
  EMOTION_REPORT: '/emotion_report',
  SLEEP_SATISFACTION: '/sleepsatisfaction', // 리포트 통합 후 EMOTION_REPORT 와 같은 화면
  SETTINGS: '/settings',
  ACCOUNT_WITHDRAWAL: '/settings/withdrawal',
  ACCOUNT_WITHDRAWAL_CONFIRM: '/settings/withdrawal/confirm',
  MORNING: '/morning',
  WAKE_ALARM: '/wakeupalarm',
  SLEEP_RATING: '/sleeprating',
  ROUTINE_BED: '/routine/bed', // 취침 루틴
  ROUTINE_WAKE: '/routine/wake', // 기상 루틴
} as const
