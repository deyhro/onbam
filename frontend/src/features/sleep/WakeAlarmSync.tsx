/**
 * [features/sleep/WakeAlarmSync.tsx] 기상 알람 예약 + 알람이 울리면 기상 알람 화면으로
 * - 앱 최상위(app/App.tsx, 라우터 안)에 한 번 넣어 둠. 화면에는 아무것도 그리지 않음
 * - 기상 시간(store/sleepPlan)이나 설정 '기상 알람'(store/wakeAlarm)이 바뀔 때마다 매일 알람을 다시 예약
 * - 알람이 울려 앱이 열리면(잠금 화면 위 포함) 기상 알람 화면(ROUTES.WAKE_ALARM)으로 이동
 *   · 앱이 꺼져 있다가 열린 경우: 처음 켜질 때 확인
 *   · 앱이 켜져 있던 경우: 'alarmRinging' 이벤트 / 앱으로 돌아올 때 확인
 * - 이미 가입을 마친 사용자(설문에서 허용을 안 물어본 경우)는 메인 홈에 처음 들어올 때 한 번만 허용을 물어봄
 * - 실제 알람(소리·잠금 화면)은 native/wakeAlarm.ts → 안드로이드 WakeAlarmPlugin (웹에서는 아무 일도 안 함)
 */
import { App as CapacitorApp } from '@capacitor/app'
import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import { useIsLoggedIn } from '../auth/tokenStorage'
import { isNativeApp } from '../../native'
import { isWakeAlarmRinging, onWakeAlarmRinging, requestAlarmPermissions, scheduleWakeAlarm, syncConsumedSkips, onExceptionsChanged } from '../../native/wakeAlarm'
import { useSleepPlan } from '../../store/sleepPlan'
import { useWakeAlarmOn } from '../../store/wakeAlarm'

export default function WakeAlarmSync() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const pathRef = useRef(pathname)
  const { wake, wakeDays, exceptions } = useSleepPlan()
  const enabled = useWakeAlarmOn()
  const loggedIn = useIsLoggedIn() // 로그아웃(토큰 없음)이면 알람을 예약하지 않고 취소

  // 기상 시간·알람 설정·로그인 상태가 바뀔 때마다 다시 예약
  useEffect(() => {
    void scheduleWakeAlarm(wake, enabled && loggedIn, wakeDays, exceptions?.wake)
  }, [wake, enabled, loggedIn, wakeDays, exceptions?.wake])

  useEffect(() => {
    pathRef.current = pathname
    // 설문을 거치지 않은(이미 가입한) 사용자: 메인 홈에서 한 번만 허용 요청 (이미 물어봤으면 아무 일도 안 함)
    if (pathname === ROUTES.HOME) void requestAlarmPermissions()
  }, [pathname])

  const openAlarm = useCallback(() => {
    if (pathRef.current !== ROUTES.WAKE_ALARM) navigate(ROUTES.WAKE_ALARM)
  }, [navigate])

  const checkRinging = useCallback(async () => {
    await syncConsumedSkips()
    if (await isWakeAlarmRinging()) openAlarm()
  }, [openAlarm])

  useEffect(() => {
    void checkRinging() // 알람으로 앱이 처음 켜진 경우
    const offEvent = onWakeAlarmRinging(openAlarm)
    const offExceptions = onExceptionsChanged()
    const resume = isNativeApp()
      ? CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) void checkRinging()
        })
      : null
    return () => {
      offEvent()
      offExceptions()
      resume?.then((h) => h.remove())
    }
  }, [checkRinging, openAlarm])

  return null
}
