/**
 * [pages/home] 0. 메인 홈 화면
 * - 화면 전체가 어젯밤 수면 만족도 점수만큼 별이 떠 있는 밤하늘 (StarSky, 별이 하나씩 천천히 반짝임)
 *   → 디자인 시트 "0-1 · 메인 홈 – 수면 만족도 · 밤하늘" 기준. 테마와 무관하게 항상 어두움
 * - 위에서부터: 설정(상태바 바로 아래 오른쪽) / 날짜·인사 / 수면 만족도 점수 (박스 없이 하늘 위에 크게) /
 *   화면 아래쪽에 오늘 밤 수면 계획 · 리포트 바로가기 (점수 자리를 넓게 두려고 아래로 붙임)
 * - 점수와 날짜는 마지막으로 수면 만족도 조사를 제출한 값 (store/sleepScore) → "N월 N일 수면 만족도"
 * - 화면 하단의 떠 있는 채팅 버튼 → 음성 대화 시트가 이 화면 위로 올라옴 (메인 홈이 뒷배경으로 그대로 남음)
 * - 화면 이동: 설정 → 설정, 수면모드 시작 → 수면모드, 리포트 바로가기 → 마이페이지 리포트
 * - '시간 변경' → 시간 변경 팝업(SleepTimeSheet). 바꾼 시간은 store/sleepPlan 에 저장 (설정·취침 루틴 자동 열기와 같은 값)
 * - 수면 계획·감정은 아직 예시 데이터 (TODO: store/ 와 서버 데이터로 교체)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import StarSky from '../../components/common/StarSky'
import { ChevronRightIcon, MoonIcon, SettingsIcon } from '../../components/common/icons'
import { EMOTION_BY_ID } from '../../constants/emotions'
import { ROUTES } from '../../constants/routes'
import ChatFab from '../../features/chat/components/ChatFab'
import ChatLayer, { type ChatMode } from '../../features/chat/components/ChatLayer'
import SleepTimeSheet from '../../features/onboarding/components/SleepTimeSheet'
import { useNickname } from '../../store/nickname'
import { setSleepPlan, useSleepPlan } from '../../store/sleepPlan'
import { formatScoreDate, useSleepScore } from '../../store/sleepScore'
import styles from './Home.module.css'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/** 'HH:MM' 형식의 취침 시각까지 남은 시간 (이미 지났으면 다음 날 기준) */
function timeUntil(target: string, now: Date) {
  const [h, m] = target.split(':').map(Number)
  const goal = new Date(now)
  goal.setHours(h, m, 0, 0)
  if (goal <= now) goal.setDate(goal.getDate() + 1)
  const minutes = Math.round((goal.getTime() - now.getTime()) / 60000)
  const hh = Math.floor(minutes / 60)
  const mm = minutes % 60
  return hh > 0 ? `${hh}시간 ${mm}분` : `${mm}분`
}

type Popup = 'time' | null

export default function HomePage() {
  const navigate = useNavigate()
  const [popup, setPopup] = useState<Popup>(null)
  const [chat, setChat] = useState<ChatMode>(null)
  // TODO: store/ 의 사용자 정보로 교체
  const nickname = useNickname()
  const plan = useSleepPlan() // 설문·설정과 같은 취침/기상 시간 (store/sleepPlan)
  const lastScore = useSleepScore()
  const topEmotion = EMOTION_BY_ID.happy

  const now = new Date()
  const today = `${now.getMonth() + 1}월 ${now.getDate()}일 ${WEEKDAYS[now.getDay()]}요일`

  return (
    <main className={`screen ${styles.page}`}>
      <StarSky score={lastScore.score} twinkle />

      <div className={styles.scroll}>
        <div className={styles.top}>
          <button type="button" aria-label="설정" className={styles.iconButton} onClick={() => navigate(ROUTES.SETTINGS)}>
            <SettingsIcon />
          </button>
        </div>

        <div className={styles.greeting}>
          <span className={styles.date}>{today}</span>
          <h1 className={styles.title}>
            {nickname}님, 오늘 하루
            <br />
            수고 많았어요
          </h1>
        </div>

        <section className={styles.scoreArea} aria-label="수면 만족도">
          <span className={styles.scoreLabel}>{formatScoreDate(lastScore.date)} 수면 만족도</span>
          <span className={styles.score}>
            <strong>{lastScore.score}</strong>
            <span>점</span>
          </span>
        </section>

        <section className={styles.plan} aria-label="오늘 밤 수면 계획">
          <div className={styles.planHead}>
            <span>오늘 밤 수면 계획</span>
            <button type="button" className={styles.planLink} onClick={() => setPopup('time')}>
              시간 변경
            </button>
          </div>
          <div className={styles.planTimes}>
            <div className={styles.planTime}>
              <span>취침</span>
              <strong>{plan.bed}</strong>
            </div>
            <div className={styles.planTime}>
              <span>기상</span>
              <strong>{plan.wake}</strong>
            </div>
          </div>
          <div className={styles.countdown}>
            <span className={styles.countdownDot} aria-hidden="true" />
            취침까지 {timeUntil(plan.bed, now)} 남았어요
          </div>
          <button type="button" className={styles.sleepButton} onClick={() => navigate(ROUTES.SLEEP_MODE)}>
            <MoonIcon size={18} strokeWidth={2} />
            수면모드 시작
          </button>
        </section>

        <button type="button" className={styles.report} onClick={() => navigate(ROUTES.EMOTION_REPORT)}>
          <span className={styles.reportText}>
            <strong>수면 만족도 리포트</strong>
            <span className={styles.reportSub}>
              이번 주 많았던 감정
              <span className={styles.emotionDot} style={{ background: topEmotion.color }} aria-hidden="true" />
              {topEmotion.label}
            </span>
          </span>
          <ChevronRightIcon size={20} />
        </button>
      </div>

      {!chat && <ChatFab className={styles.chatFab} onOpen={() => setChat('voice')} />}

      {popup === 'time' && (
        <SleepTimeSheet
          bed={plan.bed}
          wake={plan.wake}
          onClose={() => setPopup(null)}
          onSave={(bed, wake) => {
            setSleepPlan({ bed, wake })
            setPopup(null)
          }}
        />
      )}
      <ChatLayer mode={chat} onChange={setChat} />
    </main>
  )
}
