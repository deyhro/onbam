import { useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import sheet from '../../../components/common/SheetForm.module.css'
import { SOUND_TIMERS, type SoundTimer } from '../sleepSoundTimer'
import styles from './SettingsSheets.module.css'

type Props = {
  value: SoundTimer
  onSave: (minutes: SoundTimer) => void
  onClose: () => void
}

export default function SleepSoundTimerSheet({ value, onSave, onClose }: Props) {
  const [picked, setPicked] = useState(value)

  return (
    <BottomSheet label="자동 종료 타이머" onClose={onClose}>
      <div className={sheet.body}>
        <h2 className={sheet.title}>자동 종료 타이머</h2>
        <p className={sheet.desc}>설정한 시간이 지나면 소리가 꺼져요</p>
        <div className={styles.sounds}>
          {SOUND_TIMERS.map(({ minutes, label }) => (
            <button
              key={minutes}
              type="button"
              aria-pressed={picked === minutes}
              className={`${styles.sound} ${picked === minutes ? styles.soundOn : ''}`}
              onClick={() => setPicked(minutes)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={sheet.actions}>
          <button type="button" className={sheet.cancel} onClick={onClose}>취소</button>
          <PrimaryButton onClick={() => onSave(picked)}>저장</PrimaryButton>
        </div>
      </div>
    </BottomSheet>
  )
}
