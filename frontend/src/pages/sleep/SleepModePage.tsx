/**
 * [pages/sleep] 8. 수면모드 화면
 * - 디자인 시트 "app 6 · 수면모드" 기준
 * - 밤에 쓰는 화면이라 라이트/다크 모드와 상관없이 항상 어두운 색 (--night-... 변수)
 * - 현재 시각을 실시간으로 보여줌 ('오후 11:42' 처럼 오전/오후 + 12시간제, 분이 바뀔 때마다 갱신)
 * - 기상 알람 시각과 수면 사운드 플레이어
 * - '수면모드 끄기' → 메인 홈
 * - TODO: 기상 알람 시각은 store/ 의 수면 계획 값으로, 호흡 측정은 native/ 에 연결
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import { endRestSession, startSleepMode } from '../../features/sleep/api'
import SleepSoundPlayer from '../../features/settings/components/SleepSoundPlayer'
import WhiteNoiseSheet from '../../features/settings/components/WhiteNoiseSheet'
import { getSleepSoundState, playSleepSound, stopSleepSound } from '../../features/settings/sleepSoundAudio'
import { getSoundTimer, saveSoundTimer, type SoundTimer } from '../../features/settings/sleepSoundTimer'
import { getWhiteNoise, saveWhiteNoise, type WhiteNoise } from '../../features/settings/whiteNoise'
import styles from './Sleep.module.css'

/** 지금 시각 (다음 분이 시작되는 순간마다 다시 그림) */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer = 0
    const tick = () => {
      const date = new Date()
      setNow(date)
      timer = window.setTimeout(tick, 60_000 - (date.getSeconds() * 1000 + date.getMilliseconds()))
    }
    timer = window.setTimeout(tick, 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()))
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만 타이머 시작 (이후는 tick 이 다음 분을 예약)
  }, [])
  return now
}

export default function SleepModePage() {
  const navigate = useNavigate()
  const now = useNow()
  const [sound, setSound] = useState(getWhiteNoise)
  const [timer, setTimer] = useState(getSoundTimer)
  const [soundSheet, setSoundSheet] = useState(false)

  useEffect(() => {
    void playSleepSound(getWhiteNoise(), true)
    return stopSleepSound
  }, [])

  const saveSound = (nextSound: WhiteNoise, nextTimer: SoundTimer) => {
    saveWhiteNoise(nextSound)
    saveSoundTimer(nextTimer)
    setSound(nextSound)
    setTimer(nextTimer)
    setSoundSheet(false)
    if (nextSound === sound && nextTimer === timer) return
    if (nextSound !== '끄기' && getSleepSoundState().status === 'playing') {
      void playSleepSound(nextSound)
    } else stopSleepSound()
  }
  const hours = now.getHours()
  const ampm = hours < 12 ? '오전' : '오후'
  const h12 = hours % 12 === 0 ? 12 : hours % 12
  const minutes = String(now.getMinutes()).padStart(2, '0')

  // 수면모드에 들어오면 서버에 하룻밤 기록·휴식모드 기록을 만듦 (명세 API, 서버에 없으면 넘어감)
  useEffect(() => {
    void startSleepMode()
  }, [])

  // '수면모드 끄기': 휴식모드 종료 사유 USER_OFF 로 저장하고 홈으로
  const turnOff = () => {
    void endRestSession('USER_OFF')
    navigate(ROUTES.HOME)
  }

  return (
    <main className={`screen ${styles.night} ${styles.sleepMode}`}>
      <div className={styles.badge}>
        <span className={styles.badgeDot} aria-hidden="true" />
        수면모드
      </div>

      <div className={styles.clockArea}>
        <time className={styles.clockTime} dateTime={now.toISOString()} aria-label={`현재 시각 ${ampm} ${h12}시 ${minutes}분`}>
          <span className={styles.clockAmPm}>{ampm}</span>
          <span className={styles.clock}>
            {h12}:{minutes}
          </span>
        </time>
        <span className={styles.clockSub}>기상 알람 오전 7:00</span>
        <div className={styles.soundArea}>
          <SleepSoundPlayer sound={sound} timer={timer} onChange={() => setSoundSheet(true)} />
        </div>
      </div>

      <button type="button" className={styles.offButton} onClick={turnOff}>
        수면모드 끄기
      </button>
      {soundSheet && (
        <WhiteNoiseSheet value={sound} timer={timer} onSave={saveSound} onClose={() => setSoundSheet(false)} />
      )}
    </main>
  )
}
