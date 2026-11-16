/**
 * [features/routine/BedtimeRoutineWatcher.tsx] 취침 30분 전에 취침 전 루틴 화면 자동으로 띄우기
 * - 앱 최상위(app/App.tsx, 라우터 안)에 한 번 넣어 둠. 화면에는 아무것도 그리지 않음
 * - 사용자가 정한 취침 시간(store/sleepPlan)의 30분 전부터 취침 시간 전까지 앱이 켜져 있으면
 *   취침 전 루틴 화면(ROUTES.ROUTINE_BED)으로 이동
 * - 하룻밤에 한 번만 띄움 (그날 밤 취침 시간 기준으로 기억. 취침 시간을 바꾸면 바뀐 시간 기준으로 다시 띄울 수 있음)
 * - 확인 시점: 앱이 켜져 있는 동안 15초마다 + 화면 이동할 때 + 앱이 백그라운드에서 다시 돌아올 때
 * - 스플래시·로그인·설문·수면모드·기상 알람·수면 만족도 화면에서는 띄우지 않고, 그 화면을 벗어나면 띄움
 * - TODO: 앱이 완전히 꺼져 있을 때는 띄울 수 없음 → 로컬 알림(@capacitor/local-notifications) 연결 필요
 */
import { App as CapacitorApp } from '@capacitor/app'
import { useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import { isNativeApp } from '../../native'
import { getSleepPlan } from '../../store/sleepPlan'

const BEFORE_MINUTES = 30
const CHECK_MS = 15_000
const SHOWN_KEY = 'onbam.bedRoutine.shownFor' // 마지막으로 띄운 밤 ('2026-11-16 23:30' 형식)

/** 이 화면들에서는 루틴 화면으로 끌어오지 않음 */
const SKIP_PATHS: string[] = [
  ROUTES.PAGE_LIST,
  ROUTES.SPLASH,
  ROUTES.LOGIN,
  ROUTES.BAMTORI_SELECT,
  ROUTES.SLEEP_TIME,
  ROUTES.NICKNAME,
  ROUTES.GUIDE,
  ROUTES.SLEEP_MODE,
  ROUTES.WAKE_ALARM,
  ROUTES.SLEEP_RATING,
  ROUTES.ROUTINE_BED,
]

/** 지금이 '취침 30분 전 ~ 취침 시간' 사이면 그날 밤을 나타내는 키, 아니면 null */
function bedtimeWindowKey(bed: string, now = new Date()) {
  const [h, m] = bed.split(':').map(Number)
  const goal = new Date(now)
  goal.setHours(h, m, 0, 0)
  if (goal <= now) goal.setDate(goal.getDate() + 1) // 이미 지났으면 다음 취침 시간
  const minutesLeft = (goal.getTime() - now.getTime()) / 60000
  if (minutesLeft > BEFORE_MINUTES) return null
  return `${goal.getFullYear()}-${goal.getMonth() + 1}-${goal.getDate()} ${bed}`
}

function readShown() {
  try {
    return localStorage.getItem(SHOWN_KEY)
  } catch {
    return null
  }
}

function writeShown(key: string) {
  try {
    localStorage.setItem(SHOWN_KEY, key)
  } catch {
    // 저장이 막혀 있으면 이번 실행 동안만 기억 (아래 lastShown)
  }
}

export default function BedtimeRoutineWatcher() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const pathRef = useRef(pathname)
  const lastShown = useRef<string | null>(null)

  const check = useCallback(() => {
    const key = bedtimeWindowKey(getSleepPlan().bed)
    if (!key || SKIP_PATHS.includes(pathRef.current)) return
    if (readShown() === key || lastShown.current === key) return
    lastShown.current = key
    writeShown(key)
    navigate(ROUTES.ROUTINE_BED)
  }, [navigate])

  // 화면을 옮길 때마다 확인 (예: 수면 만족도 화면을 벗어난 순간)
  useEffect(() => {
    pathRef.current = pathname
    check()
  }, [pathname, check])

  // 켜져 있는 동안 주기적으로 + 앱으로 다시 돌아왔을 때
  useEffect(() => {
    const timer = window.setInterval(check, CHECK_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    document.addEventListener('visibilitychange', onVisible)
    const resume = isNativeApp()
      ? CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) check()
        })
      : null
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      resume?.then((h) => h.remove())
    }
  }, [check])

  return null
}
