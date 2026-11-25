/**
 * [features/settings/components/WhiteNoiseSheet.tsx] 수면 사운드 팝업 (디자인 시트 v3 · 수면 사운드 C안)
 * - 다 늘어놓지 않고 수면 시간과 같은 휠로 하나씩 굴려서 고름 (위 · 선택 · 아래 세 칸만 보임)
 *   1) 사운드 휠: 사용 안 함 + 사운드 6개. 고른 칸 오른쪽 ▶ = 10초 미리듣기 (다시 누르면 정지)
 *   2) 자동 종료 휠: 5분 · 15분 · 30분 · 45분 · 1시간 · 2시간 · 끄지 않음
 * - 주 버튼 '저장' 하나 → onSave(사운드, 자동 종료 분). 닫기는 오른쪽 위 X (또는 뒤 배경 · 손잡이 끌어내리기)
 * - 설정 화면과 수면모드 화면의 '사운드 변경'에서 함께 사용
 */
import { useEffect, useState } from 'react'
import { previewSleepSound, stopSleepSoundPreview, syncSleepSoundState, useSleepSoundState } from '../sleepSoundAudio'
import { PlayIcon, StopIcon } from '../../../components/common/icons'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import { WheelColumn } from '../../onboarding/components/TimeWheel'
import { WHITE_NOISES, type WhiteNoise } from '../whiteNoise'
import { SOUND_TIMERS, type SoundTimer } from '../sleepSoundTimer'
import styles from './SettingsSheets.module.css'

type Props = {
  value: WhiteNoise
  timer: SoundTimer
  onSave: (noise: WhiteNoise, minutes: SoundTimer) => void
  onClose: () => void
}

// 사운드 휠 순서: 맨 위 '사용 안 함'(끄기) → 사운드 6개
const SOUNDS: WhiteNoise[] = ['끄기', ...WHITE_NOISES]
const soundName = (sound: WhiteNoise) => (sound === '끄기' ? '사용 안 함' : sound)

export default function WhiteNoiseSheet({ value, timer, onSave, onClose }: Props) {
  const [picked, setPicked] = useState<WhiteNoise>(value)
  const [pickedTimer, setPickedTimer] = useState(timer)
  const playback = useSleepSoundState()
  const activePreview = playback.previewSound === picked
  const playing = activePreview && playback.previewStatus === 'playing'
  const loading = activePreview && playback.previewStatus === 'loading'

  // 팝업이 닫히면 미리듣기도 멈춤
  useEffect(() => () => { stopSleepSoundPreview() }, [])

  useEffect(() => {
    if (!playback.previewSound) return
    // 미리듣기 중에는 재생 상태를 1초마다 받아 옴 (10초가 끝나면 ▶ 로 돌아감)
    const refresh = window.setInterval(() => { void syncSleepSoundState() }, 1000)
    return () => window.clearInterval(refresh)
  }, [playback.previewSound, playback.previewStatus])

  const save = () => {
    stopSleepSoundPreview()
    onSave(picked, pickedTimer)
  }

  return (
    <BottomSheet label="수면 사운드" title="수면 사운드" onClose={onClose} onCloseStart={stopSleepSoundPreview}>
      <div className={`${styles.sheetBody} ${styles.compactWheels}`}>
        {/* 1. 사운드 휠 + 고른 칸 오른쪽 미리듣기 */}
        <div className={styles.wheelRow}>
          <span className={styles.wheelLabel}>사운드</span>
          <div className={styles.wheelArea}>
            <div className={styles.wheelBand} aria-hidden="true" />
            <div className={styles.soundColumn}>
              <WheelColumn
                values={SOUNDS.map(soundName)}
                index={SOUNDS.indexOf(picked)}
                label="수면 사운드"
                px={30}
                onChange={(index) => {
                  stopSleepSoundPreview() // 다른 사운드로 넘기면 미리듣기 정지
                  setPicked(SOUNDS[index])
                }}
              />
            </div>
            <button
              type="button"
              className={styles.previewButton}
              disabled={picked === '끄기'}
              aria-label={playing || loading ? '미리듣기 정지' : `${soundName(picked)} 10초 미리듣기`}
              onClick={() => {
                if (picked === '끄기') return
                if (playing || loading) stopSleepSoundPreview()
                else void previewSleepSound(picked)
              }}
            >
              {playing || loading ? <StopIcon size={16} /> : <PlayIcon size={16} />}
            </button>
          </div>
        </div>

        {/* 2. 자동 종료 휠 */}
        <div className={styles.wheelRow}>
          <span className={styles.wheelLabel}>자동 종료</span>
          <div className={styles.wheelArea}>
            <div className={styles.wheelBand} aria-hidden="true" />
            <WheelColumn
              values={SOUND_TIMERS.map(({ summary }) => summary)}
              index={SOUND_TIMERS.findIndex(({ minutes }) => minutes === pickedTimer)}
              label="사운드 자동 종료"
              px={30}
              onChange={(index) => setPickedTimer(SOUND_TIMERS[index].minutes)}
            />
          </div>
        </div>

        <PrimaryButton onClick={save}>저장</PrimaryButton>
      </div>
    </BottomSheet>
  )
}
