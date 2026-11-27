/**
 * [features/onboarding/testMode.ts] 설정 '화면 테스트'로 연 초기설정 · 약관 동의 화면인지
 * - 설정에서 navigate(경로, { state: TEST_STATE }) 로 열면 테스트
 * - 테스트일 때 각 화면은
 *   · 고른 값을 저장하지 않음 (기기 · 서버 모두 그대로)
 *   · 다음 화면으로 갈 때 TEST_STATE 를 이어 넘기고 replace 로 이동 (방문 기록에 설정 다음 한 칸만 남음)
 *   · 마지막 화면(약관 '동의하고 계속하기', 초기설정 4/4 '시작하기')에서 navigate(-1) → 설정으로 돌아감
 */
import { useLocation } from 'react-router-dom'

export const TEST_STATE = { test: true } as const

/** 지금 화면이 설정 '화면 테스트'로 열렸는지 */
export function useScreenTest() {
  return useLocation().state?.test === true
}
