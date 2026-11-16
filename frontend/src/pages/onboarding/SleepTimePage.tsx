/**
 * [pages/onboarding] 3. 설문 2/4 – 취침/기상 시간 선택 화면
 * - 디자인 시트 "app 3 · 설문 – 취침/기상 시간" 기준
 * - 오전/오후, 시, 분을 각각 위아래로 드래그(또는 방향키)해서 맞춤 (TimeWheel 컴포넌트)
 * - 두 시간 차이로 '예상 수면 시간'을 자동 계산
 * - '다음' → 고른 시간을 저장(store/sleepPlan), 알람·알림 허용을 한 번만 요청(native/wakeAlarm) 후 닉네임 설정
 *   (안드로이드 '알림 허용' 창. 안드로이드 14+ 에서 '전체 화면 알림'이 꺼져 있으면 그 설정 화면도 한 번 열림)
 *   (취침 30분 전 취침 전 루틴 자동 열기·메인 홈·설정이 이 값을 씀)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PrimaryButton from '../../components/common/PrimaryButton'
import { ROUTES } from '../../constants/routes'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import TimeWheel from '../../features/onboarding/components/TimeWheel'
import { formatDuration, fromClock, toClock, type Time } from '../../features/onboarding/sleepTime'
import { requestAlarmPermissions } from '../../native/wakeAlarm'
import { getSleepPlan, setSleepPlan } from '../../store/sleepPlan'
import styles from './Onboarding.module.css'

export default function SleepTimePage() {
  const navigate = useNavigate()
  // 처음엔 저장된 값 (없으면 취침 오후 11:30, 기상 오전 7:00 — 디자인 시트와 동일)
  const [bed, setBed] = useState<Time>(() => fromClock(getSleepPlan().bed))
  const [wake, setWake] = useState<Time>(() => fromClock(getSleepPlan().wake))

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

      <PrimaryButton className={styles.bottom} onClick={async () => {
          setSleepPlan({ bed: toClock(bed), wake: toClock(wake) })
          await requestAlarmPermissions() // 기상 알람·취침 알림용, 가입 때 한 번만
          navigate(ROUTES.NICKNAME)
        }}
      >
        다음
      </PrimaryButton>
    </main>
  )
}
