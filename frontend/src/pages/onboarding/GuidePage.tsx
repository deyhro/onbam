/**
 * [pages/onboarding] 5. 설문 4/4 – 사용법(사용설명서) 화면
 * - 디자인 시트 v3 "설문 4/4 · 사용법" 기준 (카드 · 색 상자 없이 줄과 선)
 * - 제목 '온밤은 이렇게 OO님의 수면을 챙겨요'
 * - 취침 준비 알림(취침 루틴 습관) / 기상 알람(리포트 안내) 기능 소개와 하루 예시 일정
 *   시각은 앞 화면에서 고른 취침 · 기상 시간으로 (알림 = 취침 30분 전)
 * - '시작하기' → 메인 홈. 지금 시각이 취침 쪽이면 밤 화면, 기상 쪽이면 아침 화면 (HomePage 가 판단)
 *   설정 '화면 테스트'로 열었으면 저장하지 않고 설정으로 돌아감
 */
import { useNavigate } from 'react-router-dom'
import { AlarmIcon, BellIcon } from '../../components/common/icons'
import PrimaryButton from '../../components/common/PrimaryButton'
import { ROUTES } from '../../constants/routes'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import { useOnboardingForward } from '../../features/onboarding/stepTransition'
import { useScreenTest } from '../../features/onboarding/testMode'
import styles from './Onboarding.module.css'
import { useNickname } from '../../store/nickname'
import { formatClockKo, useSleepPlan } from '../../store/sleepPlan'
import { ApiError, trySync } from '../../api/client'
import { createSettings, syncSettings } from '../../features/settings/api'

/**
 * 설문에서 고른 밤토리·취침/기상 시간·알림 설정을 서버에 처음 저장 (POST /api/users/{userId}/settings)
 * - 이미 설정이 있으면(409, 설문을 다시 한 경우) 수정(PATCH)으로 저장
 * - 서버 연결이 안 돼도 기기에는 저장되어 있으므로 홈으로 그대로 이동
 */
async function saveOnboardingSettings() {
  await trySync(async () => {
    try {
      await createSettings()
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) syncSettings()
      else throw error
    }
  })
}

/** 'HH:MM' 에서 minutes 분 앞선 시각 (예: '00:30', 30 → '00:00'). 취침 준비 알림 시각 */
function clockBefore(clock: string, minutes: number) {
  const [h, m] = clock.split(':').map(Number)
  const total = (((h * 60 + m - minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

export default function GuidePage() {
  const navigate = useNavigate()
  const forward = useOnboardingForward()
  const nickname = useNickname()
  const test = useScreenTest() // 설정 '화면 테스트'로 열었는지
  // 앞 화면(설문 2/4)에서 고른 취침 · 기상 시간 (store/sleepPlan). 알림 시각은 취침 30분 전
  const plan = useSleepPlan()
  const alertTime = formatClockKo(clockBefore(plan.bed, 30))
  const bedTime = formatClockKo(plan.bed)
  const wakeTime = formatClockKo(plan.wake)

  // 기능 두 개: 아이콘은 색 상자 없이 선 아이콘에 색만 (디자인 시트 v3). 시각은 굵게
  const features = [
    {
      title: '취침 준비 알림',
      desc: <><strong>{alertTime}</strong>, 취침 30분 전에 알려드려요. 알림을 누르면 취침 루틴이 열려, 매일 같은 순서로 잠들 준비를 하며 습관을 만들 수 있어요.</>,
      color: '#c98a3a',
      Icon: BellIcon,
    },
    {
      title: '기상 알람',
      desc: <><strong>{wakeTime}</strong>에 기본 알람음으로 깨워드려요. 일어나서 수면 만족도를 남기면, 지난밤 수면과 대화 기록을 리포트에서 함께 볼 수 있어요.</>,
      color: '#6f7cc0',
      Icon: AlarmIcon,
    },
  ]

  // 하루 예시 (점 색: 취침 준비 알림 노랑 · 취침 남색 · 기상 보라)
  const example = [
    { time: alertTime, label: '취침 준비 알림 · 취침 루틴', color: 'var(--color-accent)' },
    { time: bedTime, label: '설정한 취침 시간', color: 'var(--color-dot-bedtime)' },
    { time: wakeTime, label: '기상 알람 · 리포트', color: '#8f9ad0' },
  ]

  return (
    <main className={`screen ${styles.page} ${forward ? styles.stepForward : ''}`}>
      <SurveyHeader step={4} title={`온밤은 이렇게
${nickname}님의 수면을 챙겨요.`} />

      {/* 기능 두 개: 카드 없이 줄과 선 */}
      <div className={styles.features}>
        {features.map(({ title, desc, color, Icon }) => (
          <div key={title} className={styles.feature}>
            <span className={styles.featureIcon} style={{ color }}>
              <Icon />
            </span>
            <div>
              <b className={styles.featureTitle}>{title}</b>
              <p className={styles.featureDesc}>{desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* 하루 예시: 카드 없이 시간 줄 세 개 */}
      <p className={styles.exampleTitle}>이렇게 흘러가요.</p>
      {example.map((e) => (
        <div key={e.label} className={styles.exampleRow}>
          <span className={styles.exampleDot} style={{ background: e.color }} aria-hidden="true" />
          <span className={styles.exampleTime}>{e.time}</span>
          <span>{e.label}</span>
        </div>
      ))}

      <div className={styles.bottom}>
        <p className={styles.guideNotice}>알림을 받으려면 다음 화면에서 알림을 허용해 주세요.</p>
        <PrimaryButton
          onClick={() => {
            // 설정 '화면 테스트'면 저장하지 않고 설정으로 돌아감 (테스트는 여기서 끝)
            if (test) {
              navigate(-1)
              return
            }
            void saveOnboardingSettings()
            // 메인 홈은 지금 시각과 저장한 취침 · 기상 시간을 보고 아침 / 밤 화면을 고름 (features/sleep/skyMode)
            navigate(ROUTES.HOME)
          }}
        >
          시작하기
        </PrimaryButton>
      </div>
    </main>
  )
}
