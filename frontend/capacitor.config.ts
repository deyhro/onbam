/**
 * [capacitor.config.ts] 커패시터(안드로이드 앱) 설정
 * - appId: 앱 고유 ID (바꾸면 휴대폰에서 다른 앱으로 취급되므로 변경 금지)
 * - appName: 휴대폰 홈 화면에 보이는 앱 이름
 * - webDir: npm run build 결과물 폴더 → npx cap sync 때 android 프로젝트 안으로 복사됨
 */
import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.onbam.app',
  appName: 'ONBAM',
  webDir: 'dist',
  android: {
    // 개발 중 http 백엔드(10.0.2.2:8081) 호출 허용. 배포 전 https 서버로 바꾸고 제거할 것
    allowMixedContent: true,
  },
}

export default config
