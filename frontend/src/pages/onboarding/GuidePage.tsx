/**
 * [pages/onboarding] 5. 설문 4/4 – 사용법(사용설명서) 화면
 * - 디자인 시트 "app 4 · 설문 – 사용설명서" 기준
 * - 취침 알림 / 기상 알람 기능 소개와 하루 예시 일정
 * - '시작하기' → 메인 홈 (TODO: 알림 권한 요청은 native/ 에서 처리)
 */
import { useNavigate } from 'react-router-dom'
import { AlarmIcon, BellIcon } from '../../components/common/icons'
import PrimaryButton from '../../components/common/PrimaryButton'
import { ROUTES } from '../../constants/routes'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import styles from './Onboarding.module.css'
import { useNickname } from '../../store/nickname'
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

const FEATURES = [
  {
    title: '취침 준비 알림',
    desc: '설정한 취침 시간 30분 전, 편안한 밤을 준비하도록 알려드려요.',
    color: 'var(--color-accent)',
    Icon: BellIcon,
  },
  { title: '기상 알람', desc: '설정한 기상 시간에 기본 알람음으로 깨워드려요.', color: 'var(--color-line)', Icon: AlarmIcon },
]

const EXAMPLE = [
  { time: '오후 11:00', label: '취침 준비 알림', color: 'var(--color-accent)' },
  { time: '오후 11:30', label: '설정한 취침 시간', color: 'var(--color-dot-bedtime)' },
  { time: '오전 7:00', label: '기상 알람', color: 'var(--color-line)' },
]

export default function GuidePage() {
  const navigate = useNavigate()
  const nickname = useNickname()

  return (
    <main className={`screen ${styles.page}`}>
      <SurveyHeader step={4} title={`온밤은 이렇게\n${nickname}님의 밤을 챙겨요`} />

      <div className={styles.features}>
        {FEATURES.map(({ title, desc, color, Icon }) => (
          <div key={title} className={`${styles.card} ${styles.feature}`}>
            <div className={styles.featureIcon} style={{ background: color }}>
              <Icon />
            </div>
            <div className={styles.featureText}>
              <span className={styles.featureTitle}>{title}</span>
              <span className={styles.featureDesc}>{desc}</span>
            </div>
          </div>
        ))}
      </div>

      <div className={`${styles.card} ${styles.example}`}>
        <strong>예시</strong>
        {EXAMPLE.map((e) => (
          <div key={e.label} className={styles.exampleRow}>
            <span className={styles.exampleDot} style={{ background: e.color }} aria-hidden="true" />
            <span className={styles.exampleTime}>{e.time}</span>
            <span>{e.label}</span>
          </div>
        ))}
      </div>

      <div className={styles.guideBottom}>
        <p className={styles.guideNotice}>알림을 받으려면 다음 화면에서 알림 권한을 허용해 주세요.</p>
        <PrimaryButton
          onClick={() => {
            void saveOnboardingSettings()
            navigate(ROUTES.HOME)
          }}
        >
          시작하기
        </PrimaryButton>
      </div>
    </main>
  )
}
