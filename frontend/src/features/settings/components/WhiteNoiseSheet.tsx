import { useEffect, useState } from 'react'
import { previewSleepSound, stopSleepSoundPreview, syncSleepSoundState, useSleepSoundState } from '../sleepSoundAudio'
import { MoonIcon, PlayIcon, StopIcon } from '../../../components/common/icons'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import sheet from '../../../components/common/SheetForm.module.css'
import { WHITE_NOISES, type WhiteNoise } from '../whiteNoise'
import { SOUND_TIMERS, type SoundTimer } from '../sleepSoundTimer'
import styles from './SettingsSheets.module.css'

type Props = {
  value: WhiteNoise
  timer: SoundTimer
  onSave: (noise: WhiteNoise, minutes: SoundTimer) => void
  onClose: () => void
}

export default function WhiteNoiseSheet({ value, timer, onSave, onClose }: Props) {
  const [picked, setPicked] = useState<WhiteNoise>(value)
  const [pickedTimer, setPickedTimer] = useState(timer)
  const playback = useSleepSoundState()
  const activePreview = playback.previewSound === picked
  const playing = activePreview && playback.previewStatus === 'playing'
  const loading = activePreview && playback.previewStatus === 'loading'

  useEffect(() => () => { stopSleepSoundPreview() }, [])

  useEffect(() => {
    if (!playback.previewSound) return
    // Read the existing engine's position. Playback still owns its single 10-second deadline.
    const refresh = window.setInterval(() => { void syncSleepSoundState() }, 1000)
    return () => window.clearInterval(refresh)
  }, [playback.previewSound, playback.previewStatus])

  const save = (noise: WhiteNoise) => {
    stopSleepSoundPreview()
    onSave(noise, pickedTimer)
  }

  return (
    <BottomSheet label="수면 사운드 선택" onClose={onClose} onCloseStart={stopSleepSoundPreview}>
      <div className={`${sheet.body} ${styles.soundBody}`}>
        <div className={styles.soundContent}>
          <h2 className={sheet.title}>수면 사운드</h2>
          <p className={sheet.desc}>잠들기 전 편안하게 들을 소리를 선택해 주세요.</p>
          <div className={styles.sounds}>
            {WHITE_NOISES.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={picked === n}
                className={`${styles.sound} ${picked === n ? styles.soundOn : ''}`}
                onClick={() => {
                  if (picked !== n) stopSleepSoundPreview()
                  setPicked(n)
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <div className={styles.previewCard} aria-label="수면 사운드 미리 듣기">
            <MoonIcon size={13} />
            <span className={styles.previewTitle} title={picked === '끄기' ? undefined : picked}>
              {picked === '끄기' ? '음원을 선택해 주세요' : picked}
            </span>
            <button
              type="button"
              className={styles.previewControl}
              disabled={picked === '끄기'}
              aria-label={playing || loading ? '미리듣기 정지' : '10초 미리듣기 재생'}
              onClick={() => {
                if (picked === '끄기') return
                if (playing || loading) stopSleepSoundPreview()
                else void previewSleepSound(picked)
              }}
            >
              {playing || loading ? <StopIcon size={13} /> : <PlayIcon size={13} />}
              <span>10초 미리듣기</span>
            </button>
          </div>
          <label className={styles.soundTimer}>
            <span>사운드 자동 종료</span>
            <select value={pickedTimer} onChange={(event) => {
              const option = SOUND_TIMERS.find(({ minutes }) => String(minutes) === event.target.value)
              if (option) setPickedTimer(option.minutes)
            }}>
              {SOUND_TIMERS.map(({ minutes, summary }) => (
                <option key={minutes} value={minutes}>{summary}</option>
              ))}
            </select>
          </label>
        </div>
        <div className={sheet.actions}>
          <button type="button" className={sheet.cancel} onClick={() => save('끄기')}>
            끄기
          </button>
          <PrimaryButton onClick={() => save(picked)}>저장</PrimaryButton>
        </div>
      </div>
    </BottomSheet>
  )
}
