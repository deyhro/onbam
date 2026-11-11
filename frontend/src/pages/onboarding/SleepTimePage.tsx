/**
 * [pages/onboarding] 3. 설문 2/4 – 취침/기상 시간 선택 화면
 * - 디자인 시트 "app 3 · 설문 – 취침/기상 시간" 기준
 * - 오전/오후, 시, 분을 각각 위아래로 드래그(또는 방향키)해서 맞춤 (TimeWheel 컴포넌트)
 * - 두 시간 차이로 '예상 수면 시간'을 자동 계산
 * - '다음' → 닉네임 설정
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PrimaryButton from '../../components/common/PrimaryButton'
import { ROUTES } from '../../constants/routes'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import TimeWheel from '../../features/onboarding/components/TimeWheel'
import { formatDuration, fromClock, type Time } from '../../features/onboarding/sleepTime'
import styles from './Onboarding.module.css'

export default function SleepTimePage() {
  const navigate = useNavigate()
  // 기본값: 취침 오후 11:30, 기상 오전 7:00 (디자인 시트와 동일)
  const [bed, setBed] = useState<Time>(fromClock('23:30'))
  const [wake, setWake] = useState<Time>(fromClock('07:00'))

  return (
    <main className={`screen ${styles.page}`}>
      <SurveyHeader step={2} title={'언제 잠들고\n언제 일어나나요?'} desc="오전·오후, 시, 분을 각각 위아래로 드래그해 맞춰주세요." />

      <div className={styles.wheels}>
        <TimeWheel label="취침" dotColor="var(--color-accent)" value={bed} onChange={setBed} />
        <TimeWheel label="기상" dotColor="var(--color-line)" value={wake} onChange={setWake} />
      </div>

      <div className={styles.summary}>
        <span>예상 수면 시간</span>
        <strong>{formatDuration(bed, wake)}</strong>
      </div>

      <PrimaryButton className={styles.bottom} onClick={() => navigate(ROUTES.NICKNAME)}>
        다음
      </PrimaryButton>
    </main>
  )
}
