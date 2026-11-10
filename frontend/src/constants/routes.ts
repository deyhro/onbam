/**
 * [constants/routes.ts] 라우트 경로 상수
 * - 화면 경로 문자열을 한 곳에서 관리 (오타 방지, 경로 변경 시 한 곳만 수정)
 * - router.tsx 와 페이지 이동(navigate) 시 이 상수를 사용
 */
export const ROUTES = {
  SPLASH: '/',
  LOGIN: '/login',
  SIGNUP: '/signup',
  HOME: '/home',
  ROUTINE: '/routine',
  RECORD: '/record',
  MY: '/my',
} as const
