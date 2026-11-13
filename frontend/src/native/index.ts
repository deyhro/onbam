/**
 * [native/index.ts] 커패시터(네이티브) 기능 모음
 * - 웹/앱 환경 차이를 이곳에서 처리하여 화면 코드는 신경 쓰지 않게 함
 * - 안드로이드 뒤로가기: native/backButton.ts
 * - 상태바·내비게이션 바 높이: styles/global.css 의 --safe-top / --safe-bottom
 *   (커패시터가 넣어주는 --safe-area-inset-* 값을 함께 읽음)
 * - TODO: 기기 저장소(Preferences), 상태바 글자색 제어
 */
export { isNativeApp, pushBackHandler, useAndroidBackButton } from './backButton'
