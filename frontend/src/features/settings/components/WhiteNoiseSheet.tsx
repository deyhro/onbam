/**
 * [features/settings/components/WhiteNoiseSheet.tsx] 백색소음 선택 팝업
 * - 설정의 '백색소음'을 누르면 아래에서 올라옴 (예전 수면모드 화면 하단에 있던 선택지를 옮김)
 * - 수면 사운드 6개 중 하나 선택. '끄기'는 비활성화 값을 저장
 * - 저장하면 onSave(선택). 뒤 배경·터치 바 끌어내리기 → 변경을 취소하고 닫힘
 */
import { useEffect, useState } from 'react'
import { previewSleepSound, pauseSleepSoundPreview, resumeSleepSoundPreview, stopSleepSoundPreview, stopSleepSound, syncSleepSoundState, useSleepSoundState } from '../sleepSoundAudio'
import { MoonIcon, PauseIcon, PlayIcon } from '../../../components/common/icons'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import sheet from '../../../components/common/SheetForm.module.css'
import { WHITE_NOISES, type WhiteNoise } from '../whiteNoise'
import styles from './SettingsSheets.module.css'

type Props = {
  value: WhiteNoise
  onSave: (noise: WhiteNoise) => void
  onClose: () => void
}

export default function WhiteNoiseSheet({ value, onSave, onClose }: Props) {
  const [picked, setPicked] = useState<WhiteNoise>(value)
  const playback = useSleepSoundState()
  const activePreview = playback.previewSound === picked
  const playing = activePreview && playback.previewStatus === 'playing'
  const loading = activePreview && playback.previewStatus === 'loading'
  const progress = activePreview ? Math.min(10_000, Math.max(0, 10_000 - playback.previewRemainingMs)) : 0

  useEffect(() => () => { stopSleepSoundPreview() }, [])

  useEffect(() => {
    if (!playback.previewSound || playback.previewStatus === 'paused') return
    // Read the existing engine's position. Playback still owns its single 10-second deadline.
    const refresh = window.setInterval(() => { void syncSleepSoundState() }, 100)
    return () => window.clearInterval(refresh)
  }, [playback.previewSound, playback.previewStatus])

  const save = (noise: WhiteNoise) => {
    if (noise === '끄기') stopSleepSound()
    else stopSleepSoundPreview()
    onSave(noise)
  }

  return (
    <BottomSheet label="수면 사운드 선택" onClose={onClose}>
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
            <div className={styles.previewRow}>
              <MoonIcon size={16} />
              <div className={styles.previewText}>
                <span className={styles.previewTitle} title={picked === '끄기' ? undefined : picked}>
                  {picked === '끄기' ? '음원을 선택해 주세요' : picked}
                </span>
              </div>
              <button type="button" className={styles.previewControl} disabled={picked === '끄기' || loading}
                aria-label={playing ? '미리 듣기 일시정지' : '미리 듣기 재생'}
                onClick={() => {
                  if (picked === '끄기') return
                  if (playing) void pauseSleepSoundPreview()
                  else if (activePreview && playback.previewStatus === 'paused') void resumeSleepSoundPreview()
                  else void previewSleepSound(picked)
                }}>
                {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
                <span className={styles.previewSubtitle}>10초 미리 듣기</span>
              </button>
            </div>
            <progress className={styles.previewProgress} value={progress} max={10_000} aria-label="10초 미리 듣기 진행" />
          </div>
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
