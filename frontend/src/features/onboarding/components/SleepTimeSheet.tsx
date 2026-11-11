/**
 * [features/onboarding/components/SleepTimeSheet.tsx] 취침/기상 시간 변경 팝업
 * - 메인 홈의 '시간 변경'을 누르면 아래에서 올라오는 팝업
 * - 설문 '취침/기상 시간' 화면의 시간 휠(TimeWheel)만 가져와서 사용
 * - 저장하면 onSave('23:30', '07:00') 형식으로 돌려줌. 뒤 배경이나 '취소'를 누르면 닫힘
 */
import { useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import sheet from '../../../components/common/SheetForm.module.css'
import { formatDuration, fromClock, toClock, type Time } from '../sleepTime'
import TimeWheel from './TimeWheel'

type Props = {
  bed: string
  wake: string
  onSave: (bed: string, wake: string) => void
  onClose: () => void
}

export default function SleepTimeSheet({ bed, wake, onSave, onClose }: Props) {
  const [bedTime, setBedTime] = useState<Time>(fromClock(bed))
  const [wakeTime, setWakeTime] = useState<Time>(fromClock(wake))

  return (
    <BottomSheet label="수면 시간 변경" onClose={onClose}>
      <div className={sheet.body}>
        <h2 className={sheet.title}>수면 시간 변경</h2>
        <TimeWheel label="취침" dotColor="var(--color-accent)" value={bedTime} onChange={setBedTime} className={sheet.inset} />
        <TimeWheel label="기상" dotColor="var(--color-line)" value={wakeTime} onChange={setWakeTime} className={sheet.inset} />
        <div className={sheet.summary}>
          <span>예상 수면 시간</span>
          <strong>{formatDuration(bedTime, wakeTime)}</strong>
        </div>
        <div className={sheet.actions}>
          <button type="button" className={sheet.cancel} onClick={onClose}>
            취소
          </button>
          <PrimaryButton onClick={() => onSave(toClock(bedTime), toClock(wakeTime))}>저장</PrimaryButton>
        </div>
      </div>
    </BottomSheet>
  )
}
