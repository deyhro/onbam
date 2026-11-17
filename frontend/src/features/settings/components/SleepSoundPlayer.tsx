import { App as CapacitorApp } from '@capacitor/app'
import { useEffect, type ReactNode } from 'react'
import { MoonIcon, PauseIcon, PlayIcon, StopIcon } from '../../../components/common/icons'
import { getSleepSoundState, pauseSleepSound, resumeSleepSound, stopSleepSound, syncSleepSoundState, useSleepSoundState } from '../sleepSoundAudio'
import { usesNativeSleepSound } from '../../../native/sleepSound'
import styles from './SleepSoundPlayer.module.css'

export default function SleepSoundPlayer({ children }: { children: ReactNode }) {
  const playback = useSleepSoundState()
  const visible = playback.sound && (playback.status === 'playing' || playback.status === 'paused')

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

  const seconds = playback.remainingMs === null ? null : Math.max(0, Math.ceil(playback.remainingMs / 1000))
  const remaining = seconds === null ? '' : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} 남음`
  const status = playback.status === 'paused' ? '일시정지' : '재생 중'

  return <>
    <div className={`${styles.content} ${visible ? styles.withPlayer : ''}`}>{children}</div>
    {visible && <aside className={styles.player} aria-label="수면 사운드 플레이어">
      <MoonIcon size={24} className={styles.icon} />
      <div className={styles.text}>
        <span className={styles.title} title={playback.sound ?? undefined}>{playback.sound}</span>
        <span className={styles.status}>{status}{remaining ? ` · ${remaining}` : ''}</span>
      </div>
      <button type="button" className={styles.control} disabled={Boolean(playback.previewSound)}
        aria-label={playback.status === 'paused' ? '수면 사운드 재생' : '수면 사운드 일시정지'}
        onClick={() => { void (playback.status === 'paused' ? resumeSleepSound() : pauseSleepSound()) }}>
        {playback.status === 'paused' ? <PlayIcon /> : <PauseIcon size={20} />}
        <span className={styles.controlLabel}>{playback.status === 'paused' ? '재생' : '일시정지'}</span>
      </button>
      <button type="button" className={styles.control} aria-label="수면 사운드 종료" onClick={stopSleepSound}>
        <StopIcon />
        <span className={styles.controlLabel}>종료</span>
      </button>
    </aside>}
  </>
}
