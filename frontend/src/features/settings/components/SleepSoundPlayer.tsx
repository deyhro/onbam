/**
 * [features/settings/components/SleepSoundPlayer.tsx] 수면 사운드 플레이어 (디자인 시트 v3 · 수면모드)
 * - 카드 없이 줄과 얇은 선: [달밤토리 · 사운드 이름 · 사운드 변경 · 재생/일시정지] / [사운드 자동 종료 · 남은 시간]
 * - 재생/일시정지 버튼은 실제 소리를 멈추고 이어 줌 (sleepSoundAudio → 안드로이드 SleepSoundService)
 * - 남은 시간은 소리를 내는 쪽(안드로이드 서비스)이 세고, 화면은 1초마다 그 값을 받아 보여줌
 *   (화면이 꺼졌다 켜지면 바로 다시 받아 옴 → 꺼진 동안에도 카운트가 이어진 값)
 */
import { App as CapacitorApp } from '@capacitor/app'
import { useEffect } from 'react'
import dalbamTori from '../../../assets/bamtori/dalbam_tori.png'
import { PauseIcon, PlayIcon } from '../../../components/common/icons'
import { getSleepSoundState, pauseSleepSound, playSleepSound, resumeSleepSound, syncSleepSoundState, useSleepSoundState } from '../sleepSoundAudio'
import type { SoundTimer } from '../sleepSoundTimer'
import type { WhiteNoise } from '../whiteNoise'
import { usesNativeSleepSound } from '../../../native/sleepSound'
import styles from './SleepSoundPlayer.module.css'

type Props = {
  sound: WhiteNoise
  timer: SoundTimer
  onChange: () => void
}

export default function SleepSoundPlayer({ sound, timer, onChange }: Props) {
  const playback = useSleepSoundState()

  useEffect(() => {
    void syncSleepSoundState()
    // This samples the engine's deadline. It does not create another playback timer.
    const refresh = window.setInterval(() => {
      const current = getSleepSoundState()
      if (document.visibilityState !== 'hidden' && (current.status !== 'stopped' || current.previewSound)) {
        void syncSleepSoundState()
      }
    }, 1000)
    const resume = usesNativeSleepSound() ? CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) void syncSleepSoundState()
    }) : null
    return () => {
      window.clearInterval(refresh)
      void resume?.then(listener => listener.remove())
    }
  }, [])

  const active = playback.sound === sound
  const playing = active && playback.status === 'playing'
  const remainingMs = active ? playback.remainingMs : null
  const seconds = remainingMs === null ? null : Math.ceil(remainingMs / 1000)
  const remaining = seconds === null
    ? (sound === '끄기' ? '—' : '재생 시 시작')
    : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} 남음`

  return (
    <section className={styles.player} aria-label="수면 사운드 플레이어">
      <div className={styles.main}>
        <img src={dalbamTori} className={styles.tori} alt="달밤토리" />
        <button type="button" className={styles.change} onClick={onChange}>
          <span className={styles.title} title={sound}>{sound === '끄기' ? '수면 사운드 꺼짐' : sound}</span>
          <span className={styles.hint}>사운드 변경</span>
        </button>
        <button
          type="button"
          className={styles.control}
          disabled={sound === '끄기' || Boolean(playback.previewSound) || playback.status === 'loading'}
          aria-label={playing ? '수면 사운드 일시정지' : '수면 사운드 재생'}
          onClick={() => {
            if (playing) void pauseSleepSound()
            else if (active && playback.status === 'paused') void resumeSleepSound()
            else void playSleepSound(sound)
          }}
        >
          {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
        </button>
      </div>
      <div className={styles.timer}>
        <span>사운드 자동 종료</span>
        <span>{timer === 0 ? '종료 안 함' : remaining}</span>
      </div>
    </section>
  )
}
