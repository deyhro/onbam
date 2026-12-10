/**
 * [native/backButton.ts] 안드로이드 뒤로가기 버튼
 * - 기본 동작(앱이 바로 꺼짐) 대신 앱 안에서 뒤로 가도록 처리
 * - 순서
 *   1) 열려 있는 팝업(바텀시트)이 있으면 → 가장 위의 팝업을 닫음 (pushBackHandler 로 등록된 것)
 *   2) 시작 화면(스플래시·로그인·메인 홈)이면 → 앱 종료
 *   3) 그 외 → 이전 화면으로 이동
 * - 웹(브라우저)에서는 아무 것도 하지 않음 (브라우저 뒤로가기를 그대로 사용)
 */
import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ROUTES } from '../constants/routes'
import { transitionPage } from '../app/pageTransition'

export const isNativeApp = () => Capacitor.isNativePlatform()

/** 뒤로가기를 누르면 앱이 종료되는 화면 (더 돌아갈 곳이 없는 화면) */
const ROOT_PATHS: string[] = [ROUTES.PAGE_LIST, ROUTES.SPLASH, ROUTES.LOGIN, ROUTES.HOME]
const SLIDE_OUT_PATHS: string[] = [ROUTES.ROUTINE_BED, ROUTES.ROUTINE_WAKE, ROUTES.SETTINGS]

/** 열려 있는 팝업들의 '닫기' 함수 (나중에 열린 것이 뒤에) */
const handlers: (() => void)[] = []

/**
 * 팝업이 열릴 때 등록 → 뒤로가기를 누르면 그 팝업부터 닫힘. 돌려받은 함수로 등록 해제.
 * (components/common/BottomSheet 가 닫을 수 있는 시트에서 자동으로 사용)
 */
export function pushBackHandler(handler: () => void) {
  handlers.push(handler)
  return () => {
    const i = handlers.lastIndexOf(handler)
    if (i >= 0) handlers.splice(i, 1)
  }
}

/** 앱 최상위(라우터 안)에서 한 번 호출 */
export function useAndroidBackButton() {
  const navigate = useNavigate()
  const location = useLocation()
  const pathRef = useRef(location.pathname)
  useEffect(() => {
    pathRef.current = location.pathname
  }, [location.pathname])

  useEffect(() => {
    if (!isNativeApp()) return
    const listener = App.addListener('backButton', () => {
      const closeTopPopup = handlers[handlers.length - 1]
      if (closeTopPopup) {
        closeTopPopup()
        return
      }
      if (ROOT_PATHS.includes(pathRef.current) || window.history.length <= 1) {
        App.exitApp()
        return
      }
      if (SLIDE_OUT_PATHS.includes(pathRef.current)) {
        transitionPage('exit', () => navigate(-1))
        return
      }
      navigate(-1)
    })
    return () => {
      listener.then((l) => l.remove())
    }
  }, [navigate])
}
