/**
 * [pages/sleep] 8. 수면모드 화면
 * - 디자인 시트 "app 6 · 수면모드" 기준
 * - 밤에 쓰는 화면이라 라이트/다크 모드와 상관없이 항상 어두운 색 (--night-... 변수)
 * - 현재 시각, 기상 알람 시각, 백색소음(빗소리/파도/바람/모닥불) 선택과 음량 조절
 * - '수면모드 끄기' → 메인 홈
 * - TODO: 실제 소리 재생과 호흡 측정은 native/ 에 연결
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MicIcon, PauseIcon } from '../../components/common/icons'
import { ROUTES } from '../../constants/routes'
import styles from './Sleep.module.css'

const SOUNDS = ['빗소리', '파도', '바람', '모닥불']

export default function SleepModePage() {
  const navigate = useNavigate()
  const [sound, setSound] = useState('빗소리')
  const [volume, setVolume] = useState(40)

  return (
    <main className={`screen ${styles.night}`}>
      <div className={styles.badge}>
        <span className={styles.badgeDot} aria-hidden="true" />
        수면모드
      </div>

      <div className={styles.clockArea}>
        <span className={styles.clock}>11:42</span>
        <span className={styles.clockSub}>기상 알람 오전 7:00</span>
        <div className={styles.measure}>
          <MicIcon size={14} strokeWidth={2} />
          호흡 소리를 데시벨로 측정해 무호흡 구간을 기록해요
        </div>
      </div>

      <div className={styles.soundCard}>
        <div className={styles.soundTop}>
          <div className={styles.soundName}>
            <span>백색소음</span>
            <strong>{sound}</strong>
          </div>
          <span className={styles.timer}>30분 후 꺼짐</span>
          <button type="button" aria-label="일시정지" className={styles.pause}>
            <PauseIcon />
          </button>
        </div>
        <div className={styles.volume}>
          <label htmlFor="volume">음량</label>
          <input id="volume" type="range" min={0} max={100} value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
        </div>
        <div className={styles.sounds}>
          {SOUNDS.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={sound === s}
              className={`${styles.soundChip} ${sound === s ? styles.soundChipOn : ''}`}
              onClick={() => setSound(s)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      <button type="button" className={styles.offButton} onClick={() => navigate(ROUTES.HOME)}>
        수면모드 끄기
      </button>
    </main>
  )
}
