/**
 * [pages/home] 0. 메인 홈 화면
 * - 디자인 시트 "앱 화면 > 0 · 메인 홈" 기준
 * - 오늘 날짜와 인사, 오늘 밤 수면 계획(취침/기상 시간, 취침까지 남은 시간, 수면모드 시작),
 *   밤토리와 대화하기(말로 하기 / 글로 쓰기), 어젯밤 수면 만족도·이번 주 감정 요약
 * - 대화 카드의 아이콘은 사용자가 고른 밤토리 이미지 (배경 없음)
 * - 디자인 시트에는 라이트만 있어서, 다크 색상은 다른 화면의 다크 규칙에 맞춰 tokens.css 에 정의
 * - 지금은 예시 데이터 (TODO: store/ 와 서버 데이터로 교체, 버튼은 라우터 연결 후 화면 이동)
 */
import { MicIcon, MoonIcon, PencilIcon, SettingsIcon } from '../../components/common/icons'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { EMOTION_BY_ID } from '../../constants/emotions'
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

type Props = {
  onSettings?: () => void
  onChangeTime?: () => void
  onStartSleep?: () => void
  onVoiceChat?: () => void
  onTextChat?: () => void
  onSleepReport?: () => void
  onEmotionReport?: () => void
}

export default function HomePage({
  onSettings,
  onChangeTime,
  onStartSleep,
  onVoiceChat,
  onTextChat,
  onSleepReport,
  onEmotionReport,
}: Props) {
  // TODO: store/ 의 사용자 정보로 교체
  const nickname = '몽글이'
  const bamtori = BAMTORI_BY_ID.dan
  const plan = { bed: '23:30', wake: '07:00' }
  const lastNightScore = 78
  const topEmotion = EMOTION_BY_ID.happy

  const now = new Date()
  const today = `${now.getMonth() + 1}월 ${now.getDate()}일 ${WEEKDAYS[now.getDay()]}요일`

  return (
    <main className={`screen ${styles.page}`}>
      <div className={styles.scroll}>
        <div className={styles.top}>
          <span lang="en" className={styles.logo}>
            ONBAM
          </span>
          <button type="button" aria-label="설정" className={styles.iconButton} onClick={onSettings}>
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

        <section className={styles.plan} aria-label="오늘 밤 수면 계획">
          <div className={styles.planHead}>
            <span>오늘 밤 수면 계획</span>
            <button type="button" className={styles.planLink} onClick={onChangeTime}>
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
          <button type="button" className={styles.sleepButton} onClick={onStartSleep}>
            <MoonIcon size={18} strokeWidth={2} />
            수면모드 시작
          </button>
        </section>

        <section className={styles.card} aria-label={`${bamtori.name}와 대화하기`}>
          <div className={styles.toryRow}>
            <img src={bamtori.image} alt="" className={styles.toryImage} />
            <div className={styles.toryText}>
              <span>{bamtori.name}</span>
              <strong>오늘 기분을 들려줄래요?</strong>
            </div>
          </div>
          <div className={styles.chatButtons}>
            <button type="button" className={styles.chatButton} onClick={onVoiceChat}>
              <MicIcon size={16} strokeWidth={2} />
              말로 하기
            </button>
            <button type="button" className={styles.chatButton} onClick={onTextChat}>
              <PencilIcon size={16} strokeWidth={2} />
              글로 쓰기
            </button>
          </div>
        </section>

        <div className={styles.summary}>
          <button type="button" className={styles.summaryCard} onClick={onSleepReport}>
            <span className={styles.summaryLabel}>어젯밤 수면 만족도</span>
            <span className={styles.summaryScore}>
              {lastNightScore}
              <span> 점</span>
            </span>
          </button>
          <button type="button" className={styles.summaryCard} onClick={onEmotionReport}>
            <span className={styles.summaryLabel}>이번 주 많았던 감정</span>
            <span className={styles.summaryEmotion}>
              <span className={styles.emotionDot} style={{ background: topEmotion.color }} aria-hidden="true" />
              {topEmotion.label}
            </span>
          </button>
        </div>
      </div>
    </main>
  )
}
