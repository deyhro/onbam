/**
 * [layouts/MainLayout.tsx] 공통 레이아웃 (하단 탭 포함)
 * - 홈/루틴/기록/마이페이지처럼 하단 탭이 보이는 화면을 감싸는 레이아웃
 * - 헤더, 하단 네비게이션은 components/layout 에서 가져와 배치
 * - 라우터 연결 후 children 대신 <Outlet />으로 교체 예정
 */
import type { ReactNode } from 'react'

export default function MainLayout({ children }: { children?: ReactNode }) {
  return <div>{children}</div>
}
