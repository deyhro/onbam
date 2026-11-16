/**
 * [features/settings/components/WhiteNoiseSheet.tsx] 백색소음 선택 팝업
 * - 설정의 '백색소음'을 누르면 아래에서 올라옴 (예전 수면모드 화면 하단에 있던 선택지를 옮김)
 * - 수면 사운드 6개 중 하나 선택. '끄기'는 비활성화 값을 저장
 * - 저장하면 onSave(선택). 뒤 배경·터치 바 끌어내리기 → 변경을 취소하고 닫힘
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
    <BottomSheet label="수면 사운드 선택" onClose={onClose}>
      <div className={sheet.body}>
        <h2 className={sheet.title}>수면 사운드</h2>
        <p className={sheet.desc}>잠들기 전 편안하게 들을 소리를 선택해 주세요.</p>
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
          <button type="button" className={sheet.cancel} onClick={() => onSave('끄기')}>
            끄기
          </button>
          <PrimaryButton onClick={() => onSave(picked)}>저장</PrimaryButton>
        </div>
      </div>
    </BottomSheet>
  )
}
