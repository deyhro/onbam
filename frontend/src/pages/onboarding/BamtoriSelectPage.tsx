/**
 * [pages/onboarding] 2. 설문 1/4 – 밤토리 선택 화면
 * - 디자인 시트 "app 2 · 설문 – 밤토리 선택" 기준
 * - 4종 밤토리 중 대화할 친구 하나를 선택 (기본값: 단밤토리, BamtoriPicker 컴포넌트)
 * - '다음' → 취침/기상 시간. 선택한 밤토리는 TODO: store/ 에 저장
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PrimaryButton from '../../components/common/PrimaryButton'
import type { BamtoriId } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import BamtoriPicker from '../../features/onboarding/components/BamtoriPicker'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import styles from './Onboarding.module.css'

export default function BamtoriSelectPage() {
  const navigate = useNavigate()
  const [picked, setPicked] = useState<BamtoriId>('dan')

  return (
    <main className={`screen ${styles.page} ${styles.toryPage}`}>
      <SurveyHeader
        step={1}
        title={'함께 이야기할\n밤토리를 골라주세요'}
        desc={'서로 다른 네 친구가\n당신의 마음 이야기를 함께 만들어 갑니다.'}
      />

      <BamtoriPicker value={picked} onChange={setPicked} className={styles.toryGrid} />

      <PrimaryButton onClick={() => navigate(ROUTES.SLEEP_TIME)}>다음</PrimaryButton>
    </main>
  )
}
