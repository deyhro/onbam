/**
 * [features/settings/components/WhiteNoiseSheet.tsx] 백색소음 선택 팝업
 * - 설정의 '백색소음'을 누르면 아래에서 올라옴 (예전 수면모드 화면 하단에 있던 선택지를 옮김)
 * - 빗소리 / 파도 / 바람 / 모닥불 / 끄기 중 하나
 * - 저장하면 onSave(선택). 뒤 배경·터치 바 끌어내리기·'취소' → 닫힘
 * - TODO: 실제 소리 재생은 native/ 에 연결
 */
import { useState } from 'react'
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

  return (
    <BottomSheet label="백색소음 선택" onClose={onClose}>
      <div className={sheet.body}>
        <h2 className={sheet.title}>백색소음</h2>
        <p className={sheet.desc}>수면모드에서 틀어 줄 소리를 골라주세요.</p>
        <div className={styles.sounds}>
          {WHITE_NOISES.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={picked === n}
              className={`${styles.sound} ${picked === n ? styles.soundOn : ''}`}
              onClick={() => setPicked(n)}
            >
              {n}
            </button>
          ))}
        </div>
        <div className={sheet.actions}>
          <button type="button" className={sheet.cancel} onClick={onClose}>
            취소
          </button>
          <PrimaryButton onClick={() => onSave(picked)}>저장</PrimaryButton>
        </div>
      </div>
    </BottomSheet>
  )
}
