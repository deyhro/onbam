/**
 * [features/onboarding/components/BamtoriSheet.tsx] 밤토리 변경 팝업 (디자인 시트 v3)
 * - 설정의 '내 밤토리'를 누르면 아래에서 올라오는 팝업
 * - 설문 1/4 와 같은 밤토리 선택(BamtoriPicker): 카드 상자 없이 얼굴 + 이름 + 설명, 고른 밤토리만 테두리
 * - 주 버튼 '저장' 하나 → onSave(선택한 밤토리 id). 닫기는 오른쪽 위 X (또는 뒤 배경 · 손잡이 끌어내리기)
 */
import { useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import type { BamtoriId } from '../../../constants/bamtori'
import styles from '../../settings/components/SettingsSheets.module.css'
import BamtoriPicker from './BamtoriPicker'

type Props = {
  value: BamtoriId
  onSave: (id: BamtoriId) => void
  onClose: () => void
}

export default function BamtoriSheet({ value, onSave, onClose }: Props) {
  const [picked, setPicked] = useState<BamtoriId>(value)

  return (
    <BottomSheet label="내 밤토리 바꾸기" title="내 밤토리 바꾸기" onClose={onClose}>
      <div className={styles.sheetBody}>
        <BamtoriPicker value={picked} onChange={setPicked} />
        <PrimaryButton onClick={() => onSave(picked)}>저장</PrimaryButton>
      </div>
    </BottomSheet>
  )
}
