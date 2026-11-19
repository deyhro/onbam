/**
 * [native/kakaoLogin.ts] 카카오 로그인 네이티브 플러그인 연결
 * - 안드로이드 KakaoLoginPlugin.java(@CapacitorPlugin name = "KakaoLogin")를 웹에서 부르는 통로
 * - login(): 카카오톡(없으면 카카오 계정)으로 로그인하고 카카오 액세스 토큰을 돌려줌
 * - 사용자가 취소하면 code 가 'CANCELLED' 인 에러가 던져짐
 */
import { registerPlugin } from '@capacitor/core'

interface KakaoLoginPlugin {
  login(): Promise<{ accessToken: string }>
}

export const KakaoLogin = registerPlugin<KakaoLoginPlugin>('KakaoLogin')

/** 사용자가 카카오 로그인을 취소해서 난 에러인지 확인 (취소는 오류 문구를 띄우지 않기 위해) */
export function isKakaoLoginCancelled(error: unknown) {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'CANCELLED'
}
