/**
 * [pages/onboarding] 4. 설문 3/4 – 닉네임 설정 화면
 * - 디자인 시트 v3 "설문 3/4 · 닉네임" 기준
 * - 입력칸은 상자 없이 아래 선 하나. 2~10자, 한글/영문/숫자만 허용 (features/onboarding/nickname.ts)
 *   조건에 안 맞을 때만 빨간 안내 한 줄
 * - 아래: 1/4에서 고른 밤토리가 말풍선으로 인사
 * - '다음' → 사용법 (설정 '화면 테스트'로 열었으면 닉네임을 저장하지 않고 4/4 테스트 화면으로)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PrimaryButton from '../../components/common/PrimaryButton'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import { NICKNAME_MAX as MAX, validateNickname } from '../../features/onboarding/nickname'
import { onboardingNextOptions, useOnboardingForward } from '../../features/onboarding/stepTransition'
import { useScreenTest } from '../../features/onboarding/testMode'
import { getBamtori } from '../../store/bamtori'
import { getNickname, setNickname } from '../../store/nickname'
import { syncNickname } from '../../features/settings/api'
import styles from './Onboarding.module.css'

export default function NicknamePage() {
  const navigate = useNavigate()
  const forward = useOnboardingForward()
  const [nick, setNick] = useState(getNickname)
  const { ok, hint, tone } = validateNickname(nick)
  const bamtori = BAMTORI_BY_ID[getBamtori()] // 1/4 에서 고른 밤토리
  const test = useScreenTest() // 설정 '화면 테스트'로 열었는지

  return (
    <main className={`screen ${styles.page} ${forward ? styles.stepForward : ''}`}>
      <SurveyHeader
        step={3}
        title={'온밤에서 불릴\n닉네임을 정해주세요.'}
        desc={'밤토리가 이 이름으로 불러드려요.\n설정에서 언제든 바꿀 수 있어요.'}
      />

      {/* 입력칸: 상자 없이 아래 선 + 오른쪽 글자 수 */}
      <label className={styles.field}>
        <input
          type="text"
          maxLength={MAX}
          value={nick}
          aria-label="닉네임"
          placeholder="2~10자로 입력해 주세요."
          className={styles.input}
          onChange={(e) => setNick(e.target.value.slice(0, MAX))}
        />
        <span className={styles.counter}>
          {Array.from(nick).length}/{MAX}
        </span>
      </label>
      {tone === 'error' && <p className={styles.hintError} role="alert">{hint}</p>}

      {/* 밤토리 인사: 이름표 + 꼬리 달린 말풍선 */}
      <div className={styles.greet}>
        <img src={bamtori.image} alt={bamtori.name} />
        <div className={styles.greetText}>
          <span className={styles.greetName}>{bamtori.name}</span>
          <p className={styles.bubble} aria-live="polite">
            {ok ? <>{nick}님, 반가워요!<br />오늘 밤도 함께할게요.</> : '어떻게 불러드리면 좋을까요?'}
          </p>
        </div>
      </div>

      <div className={styles.bottom}>
        <PrimaryButton disabled={!ok} onClick={() => {
            // 설정 '화면 테스트'면 닉네임을 바꾸지 않고 다음 테스트 화면으로
            if (test) {
              navigate(ROUTES.GUIDE, onboardingNextOptions(true))
              return
            }
            setNickname(nick)
            void syncNickname(nick)
            navigate(ROUTES.GUIDE, onboardingNextOptions(false))
          }}>
          다음
        </PrimaryButton>
      </div>
    </main>
  )
}
