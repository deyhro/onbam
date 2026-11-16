/**
 * [pages/routine] 12-B. 기상 루틴 화면
 * - 밝은 화면 + 깐밤토리. 디자인 시트 "10 · 아침 활동 추천" 목록형 배치
 * - 취침 루틴과 탭으로 오가지 않고 각각 따로 들어옴 (ROUTES.ROUTINE_WAKE, 설정 > 루틴에서도 들어옴)
 * - 본문은 features/routine/components/RoutineBoard
 */
import RoutineBoard from '../../features/routine/components/RoutineBoard'

export default function WakeRoutinePage() {
  return <RoutineBoard kind="wake" />
}
