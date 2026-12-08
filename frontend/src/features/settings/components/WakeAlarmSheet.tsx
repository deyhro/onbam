/**
 * [features/settings/components/WakeAlarmSheet.tsx] 기상 알람 팝업
 * - 설정의 '기상 알람' 행 꺾쇠를 누르면 아래에서 올라옴 (설정 행에는 토글이 없음)
 * - 위: '알람' 켜기 토글 (켜고 끄는 것은 설정 화면의 change 와 같은 처리)
 * - 가운데: 휴대폰 알람음 목록. 개수는 정해져 있지 않음 (native/wakeAlarm.getAlarmSounds)
 *   · 줄을 누르면 고름 (체크 표시). 오른쪽 ▶ 는 10초 미리 듣기 (다시 누르면 정지)
 *   · 목록이 길면 손으로 내려 봄 (스크롤바는 숨김)
 * - 아래 '저장' 버튼으로 고른 알람음을 이 기기에 저장하고, 이름은 계정(서버)에도 저장 (onSaved). X·뒤 배경으로 닫으면 저장하지 않음
 *   · 알람음을 누르지 않고 '저장'만 누르면 바꾸지 않음 (이 휴대폰에 없는 소리라 기본 알람음으로 보일 때 계정의 이름이 지워지지 않도록)
 */
import { useEffect, useRef, useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import Toggle from '../../../components/common/Toggle'
import { PlayIcon, StopIcon } from '../../../components/common/icons'
import { getAlarmSound, getAlarmSounds, previewAlarmSound, saveAlarmSoundName, setAlarmSound, stopAlarmPreview, toAlarmSoundName } from '../../../native/wakeAlarm'
import styles from './WakeAlarmSheet.module.css'

type Props = {
  on: boolean
  onToggle: (on: boolean) => void
  onSaved: () => void // 알람음을 바꿔 저장했을 때 (서버에도 올리기)
  onClose: () => void
}

type Sound = { title: string; uri: string }

const PREVIEW_MS = 10_000

export default function WakeAlarmSheet({ on, onToggle, onSaved, onClose }: Props) {
  const [sounds, setSounds] = useState<Sound[]>([{ title: '기본 알람음', uri: '' }])
  const [picked, setPicked] = useState('') // 지금 고른 알람음 (빈 값 = 기본 알람음)
  const [touched, setTouched] = useState(false) // 알람음을 직접 눌러 골랐는지
  const [playing, setPlaying] = useState<string | null>(null) // 지금 미리 듣는 알람음
  const timer = useRef<number | undefined>(undefined)

  // 열릴 때 휴대폰 알람음 목록과 저장된 알람음을 읽음
  useEffect(() => {
    let cancelled = false
    void Promise.all([getAlarmSounds(), getAlarmSound()]).then(([list, saved]) => {
      if (cancelled) return
      setSounds(list)
      setPicked(saved)
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  // 저장된 알람음이 목록에 없으면(삭제된 소리) 기본 알람음으로 보임
  const current = sounds.some((sound) => sound.uri === picked) ? picked : ''

  const togglePreview = (uri: string) => {
    window.clearTimeout(timer.current)
    if (playing === uri) {
      void stopAlarmPreview()
      setPlaying(null)
      return
    }
    void previewAlarmSound(uri)
    setPlaying(uri)
    timer.current = window.setTimeout(() => setPlaying(null), PREVIEW_MS)
  }

  const save = () => {
    void stopAlarmPreview() // 듣던 미리듣기 멈추기 (저장은 시트의 닫기 동작을 거치지 않아서 직접 멈춤)
    const sound = sounds.find((item) => item.uri === current)
    if (touched && sound) {
      saveAlarmSoundName(toAlarmSoundName(sound))
      void setAlarmSound(current)
      onSaved()
    }
    onClose()
  }

  return (
    <BottomSheet label="기상 알람" title="기상 알람" onClose={onClose} onCloseStart={() => void stopAlarmPreview()}>
      <div className={styles.sheetBody}>
        <div className={styles.toggleRow}>
          <span className={styles.toggleLabel}>알람</span>
          <Toggle label="알람" checked={on} onChange={onToggle} />
        </div>

        <div className={styles.section}>
          <span className={styles.sectionTitle}>알람음</span>
          <div className={styles.list}>
            {sounds.map((sound) => {
              const selected = sound.uri === current
              const isPlaying = playing === sound.uri
              return (
                <div key={sound.uri || 'default'} className={styles.row}>
                  <button
                    type="button"
                    className={styles.name}
                    aria-pressed={selected}
                    onClick={() => {
                      setPicked(sound.uri)
                      setTouched(true)
                    }}
                  >
                    <span className={styles.nameText}>{sound.title}</span>
                    {selected && (
                      <svg className={styles.check} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    )}
                  </button>
                  <button
                    type="button"
                    className={styles.playButton}
                    aria-label={isPlaying ? `${sound.title} 미리듣기 정지` : `${sound.title} 10초 미리듣기`}
                    onClick={() => togglePreview(sound.uri)}
                  >
                    {isPlaying ? <StopIcon size={18} /> : <PlayIcon size={18} />}
                  </button>
                </div>
              )
            })}
          </div>
        </div>

        <PrimaryButton onClick={save}>저장</PrimaryButton>
      </div>
    </BottomSheet>
  )
}
