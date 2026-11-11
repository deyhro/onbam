/**
 * [features/onboarding/components/BamtoriSheet.tsx] 밤토리 변경 팝업
 * - 설정의 '내 밤토리'를 누르면 아래에서 올라오는 팝업
 * - 설문의 밤토리 4종 선택 카드(BamtoriPicker)를 그대로 사용
 * - 저장하면 onSave(선택한 밤토리 id). 뒤 배경이나 '취소'를 누르면 닫힘
 */
import { useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import sheet from '../../../components/common/SheetForm.module.css'
import type { BamtoriId } from '../../../constants/bamtori'
import BamtoriPicker from './BamtoriPicker'

type Props = {
  value: BamtoriId
  onSave: (id: BamtoriId) => void
  onClose: () => void
}

export default function BamtoriSheet({ value, onSave, onClose }: Props) {
  const [picked, setPicked] = useState<BamtoriId>(value)

  return (
    <BottomSheet label="내 밤토리 바꾸기" onClose={onClose}>
      <div className={sheet.body}>
        <h2 className={sheet.title}>내 밤토리 바꾸기</h2>
        <p className={sheet.desc}>함께 이야기할 밤토리를 골라주세요.</p>
        <BamtoriPicker value={picked} onChange={setPicked} />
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
