/**
 * [features/routine/BedtimeNotification.tsx] 취침 30분 전 상태바 알림 연결
 * - 앱 최상위(app/App.tsx, 라우터 안)에 한 번 넣어 둠. 화면에는 아무것도 그리지 않음
 * - 취침 시간(store/sleepPlan)이나 설정 '취침 알림'(store/bedAlert)이 바뀔 때마다 알림을 다시 예약
 *   → 앱이 꺼져 있어도 매일 취침 30분 전에 '달밤토리' 알림이 뜸
 * - 알림을 누르면 취침 전 루틴 화면으로 이동
 *   · 앱이 꺼져 있다가 알림으로 열리면 스플래시 → 로그인부터 시작하므로,
 *     그 화면들(아래 WAIT_PATHS)을 지나 앱 안으로 들어온 뒤에 이동
 * - 실제 예약·권한 처리는 native/notifications.ts (웹에서는 아무 일도 안 함)
 * - 앱이 켜져 있을 때 화면을 바로 바꾸는 건 BedtimeRoutineWatcher 가 따로 처리
 */
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import { useIsLoggedIn } from '../auth/tokenStorage'
import { onNotificationTap, scheduleBedReminder } from '../../native/notifications'
import { PERMISSIONS_CHANGED } from '../../native/wakeAlarm'
import { useBedAlert } from '../../store/bedAlert'
import { useSleepPlan } from '../../store/sleepPlan'

/** 이 화면들을 지나간 뒤에 알림 화면으로 이동 (시작·로그인·설문) */
const WAIT_PATHS: string[] = [
  ROUTES.PAGE_LIST,
  ROUTES.SPLASH,
  ROUTES.LOGIN,
  ROUTES.BAMTORI_SELECT,
  ROUTES.SLEEP_TIME,
  ROUTES.NICKNAME,
  ROUTES.GUIDE,
]

export default function BedtimeNotification() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const pathRef = useRef(pathname)
  const { bed, bedDays, wake, wakeDays, exceptions } = useSleepPlan()
  const enabled = useBedAlert()
  const loggedIn = useIsLoggedIn() // 로그아웃(토큰 없음)이면 알림을 예약하지 않고 취소
  const pending = useRef<string | null>(null) // 시작·로그인 화면에서 누른 알림의 이동할 화면

  // 취침 시간·알림 설정·로그인 상태가 바뀔 때마다 + 알림 허용을 받은 직후 다시 예약
  useEffect(() => {
    void scheduleBedReminder(bed, enabled && loggedIn, bedDays, exceptions?.bed, wake, wakeDays)
    const again = () => void scheduleBedReminder(bed, enabled && loggedIn, bedDays, exceptions?.bed, wake, wakeDays)
    window.addEventListener(PERMISSIONS_CHANGED, again)
    return () => window.removeEventListener(PERMISSIONS_CHANGED, again)
  }, [bed, enabled, loggedIn, bedDays, wake, wakeDays, exceptions?.bed])

  // 알림을 누르면: 앱 안이면 바로, 시작·로그인 화면이면 지나간 뒤에 이동
  useEffect(() => {
    pathRef.current = pathname
    if (pending.current && !WAIT_PATHS.includes(pathname)) {
      const route = pending.current
      pending.current = null
      navigate(route)
    }
  }, [pathname, navigate])
  useEffect(
    () =>
      onNotificationTap((route) => {
        if (WAIT_PATHS.includes(pathRef.current)) pending.current = route
        else navigate(route)
      }),
    [navigate],
  )
  return null
}
