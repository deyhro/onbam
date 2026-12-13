/**
 * [pages/onboarding] 2. 설문 1/4 – 밤토리 선택 화면
 * - 디자인 시트 v3 "설문 1/4 · 밤토리" 기준 (카드 상자 없이, 고른 밤토리만 테두리)
 * - 4종 밤토리 중 대화할 친구 하나를 선택 (기본값: 단밤토리, BamtoriPicker 컴포넌트)
 * - '다음' → 선택한 밤토리를 저장(store/bamtori)하고 취침/기상 시간으로
 *   (설정 '화면 테스트'로 열었으면 저장하지 않고 테스트로 2/4 화면만 이어서 보여줌)
 * - 카드 두 줄은 위쪽에 붙여 모으고(사이 여백 10px), '다음' 버튼은 화면 맨 아래(내비게이션 바 바로 위)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PrimaryButton from '../../components/common/PrimaryButton'
import type { BamtoriId } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import BamtoriPicker from '../../features/onboarding/components/BamtoriPicker'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import { onboardingNextOptions } from '../../features/onboarding/stepTransition'
import { useScreenTest } from '../../features/onboarding/testMode'
import { getBamtori, setBamtori } from '../../store/bamtori'
import styles from './Onboarding.module.css'

export default function BamtoriSelectPage() {
  const navigate = useNavigate()
  const [picked, setPicked] = useState<BamtoriId>(getBamtori)
  const test = useScreenTest() // 설정 '화면 테스트'로 열었는지

  return (
    <main className={`screen ${styles.page}`}>
      <SurveyHeader
        step={1}
        title={'함께 이야기할\n밤토리를 골라주세요.'}
        desc={'서로 다른 네 친구가\n당신의 마음 이야기를 함께 만들어 가요.'}
      />

      <BamtoriPicker value={picked} onChange={setPicked} className={styles.toryGrid} />

      <div className={styles.bottom}>
        <PrimaryButton
          onClick={() => {
            // 설정 '화면 테스트'면 저장하지 않고 다음 테스트 화면으로
            if (test) {
              navigate(ROUTES.SLEEP_TIME, onboardingNextOptions(true))
              return
            }
            setBamtori(picked)
            navigate(ROUTES.SLEEP_TIME, onboardingNextOptions(false))
          }}
        >
          다음
        </PrimaryButton>
      </div>
    </main>
  )
}
