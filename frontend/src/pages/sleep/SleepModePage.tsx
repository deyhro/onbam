/**
 * [pages/sleep] 8. 수면모드 화면
 * - 디자인 시트 "app 6 · 수면모드" 기준
 * - 밤에 쓰는 화면이라 라이트/다크 모드와 상관없이 항상 어두운 색 (--night-... 변수)
 * - 현재 시각, 기상 알람 시각 (백색소음 선택·음량은 설정 화면으로 옮김)
 * - '수면모드 끄기' → 메인 홈
 * - TODO: 실제 소리 재생과 호흡 측정은 native/ 에 연결
 */
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import styles from './Sleep.module.css'

export default function SleepModePage() {
  const navigate = useNavigate()

  return (
    <main className={`screen ${styles.night}`}>
      <div className={styles.badge}>
        <span className={styles.badgeDot} aria-hidden="true" />
        수면모드
      </div>

      <div className={styles.clockArea}>
        <span className={styles.clock}>11:42</span>
        <span className={styles.clockSub}>기상 알람 오전 7:00</span>
      </div>

      <button type="button" className={styles.offButton} onClick={() => navigate(ROUTES.HOME)}>
        수면모드 끄기
      </button>
    </main>
  )
}
