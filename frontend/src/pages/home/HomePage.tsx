/**
 * [pages/home] 0. 메인 홈 화면 (디자인 시트 v3 "수정 후 · 글래스 · Pretendard" + v4 그레인)
 * - 시간대에 따라 하늘이 바뀜 (features/sleep/skyMode)
 *   · 기상 시간 ~ 취침 3시간 전: 아침 하늘 (MorningSky) — 점수만큼 해가 높이 뜨고 빛 입자가 반짝임.
 *     열릴 때 해가 떠오르고 점수 숫자가 0부터 올라감 (애니메이션은 예전 그대로)
 *   · 그 밖의 시간: 밤하늘 (StarSky) — 점수만큼 별이 떠 있고 하나씩 반짝임 (예전 그대로)
 *   · 하늘 위에 v4 그레인 한 겹 (8%)
 * - 위에서부터: 날짜 · 설정 / 인사 한 줄 / (남는 공간) / 어젯밤 수면 만족도 점수 + 리포트 보기 /
 *   오늘의 수면 계획 글래스 띠 (가로 전체, 모서리 없음) / 채팅 버튼 자리
 * - 수면 계획 글래스 띠: 시간 변경 + 루틴 두 줄 (아침은 기상 루틴이 위, 밤은 취침 루틴이 위)
 *   · 각 줄: 시각 + 루틴 이름 + 'N개 중 M개 완료' (store/routineSelection 의 useRoutineProgress) → 누르면 루틴 화면
 * - 점수와 날짜는 마지막으로 수면 만족도 조사를 제출한 값 (store/sleepScore)
 * - 화면 하단의 떠 있는 채팅 버튼 → 음성 대화 시트가 이 화면 위로 올라옴 (채팅 버튼 · 채팅창은 예전 그대로)
 *   취침 루틴의 '밤토리와 대화하기'로 들어오면 (state.openChat) 채팅창이 바로 올라옴
 * - 수면모드는 채팅창의 수면모드 버튼으로 들어감 (v3: 홈의 '수면모드 시작' 버튼 없음)
 * - '시간 변경' → 설정과 같은 '수면 시간 설정' 팝업(SleepTimeSheet, 요일별). 바꾼 시간은 store/sleepPlan 에 저장
 * - 루틴 줄 오른쪽: 진척 도넛(RoutineDonut). 전부 실천하면 체크
 * - ratingScore: 수면 만족도 화면이 이 화면을 뒷배경으로 쓸 때 슬라이더 점수 (pages/sleep/SleepRatingSheetPage)
 *   → 하늘 · 점수가 슬라이더를 따라 바뀌고, 수면 계획 · 채팅 버튼은 숨김 (만족도 팝업과 겹치지 않도록)
 * - 튜토리얼(features/tutorial/HomeTutorial): 이 기기에서 아직 안 봤으면 홈 위에 한 번 뜸
 *   채팅 → 리포트 보기 → 수면 계획 → 설정 자리를 차례로 밝혀 설명. 만족도 뒷배경 · 채팅창이 열려 있을 때는 안 뜸
 *   설정의 '튜토리얼'로 들어오면(state.tutorial) 다시 뜨고, 끝나면 설정으로 돌아감
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import MorningSky from '../../components/common/MorningSky'
import StarSky from '../../components/common/StarSky'
import { ChevronRightIcon, SettingsIcon } from '../../components/common/icons'
import { MORNING_INTRO_MS } from '../../constants/morningSky'
import { ROUTES } from '../../constants/routes'
import ChatFab from '../../features/chat/components/ChatFab'
import ChatLayer, { type ChatMode } from '../../features/chat/components/ChatLayer'
import SleepTimeSheet from '../../features/onboarding/components/SleepTimeSheet'
import { formatDuration, fromClock } from '../../features/onboarding/sleepTime'
import { transitionPage } from '../../app/pageTransition'
import { useSkyMode, type SkyMode } from '../../features/sleep/skyMode'
import HomeTutorial, { type TutorialTargets } from '../../features/tutorial/components/HomeTutorial'
import { loadHomeFromServer } from '../../features/sleep/api'
import { syncSettings } from '../../features/settings/api'
import { useBedAlert } from '../../store/bedAlert'
import { useNickname } from '../../store/nickname'
import { useRoutineProgress } from '../../store/routineSelection'
import { setSleepPlan, useSleepPlan } from '../../store/sleepPlan'
import { formatScoreDate, toDateKey, useSleepScore } from '../../store/sleepScore'
import { setTutorialSeen, useTutorialSeen } from '../../store/tutorial'
import styles from './Home.module.css'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
// Set to false to restore the original night sky with stationary glows.
const ANIMATE_HOME_NIGHT_SKY = true
const playedScoreIntros = new Set<SkyMode>()

/** 'HH:MM' 에서 minutes 분 앞선 시각 (예: '23:30', 30 → '23:00'). 취침 준비 알림 시각 */
function clockBefore(clock: string, minutes: number) {
  const [h, m] = clock.split(':').map(Number)
  const total = (((h * 60 + m - minutes) % 1440) + 1440) % 1440
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/** 앱을 연 동안 아침과 밤의 첫 점수 표시에서 각각 한 번 실행합니다. */
function CountUpScore({ score, mode }: { score: number; mode: SkyMode }) {
  const [animate] = useState(() =>
    !playedScoreIntros.has(mode) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [shown, setShown] = useState(animate ? 0 : score)
  useEffect(() => {
    if (!animate) return
    let start: number | undefined
    const tick = (now: number) => {
      if (start === undefined) {
        if (playedScoreIntros.has(mode)) {
          setShown(score)
          return
        }
        playedScoreIntros.add(mode)
        start = now
      }
      const t = Math.min(1, (now - start) / MORNING_INTRO_MS)
      setShown(Math.round(score * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    let frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [score, mode, animate])
  return shown
}

/**
 * 루틴 진척 도넛 (꺾쇠 왼쪽, 24px · 링 두께 4)
 * - 고른 루틴 중 실천한 비율만큼 연두 고리가 채워짐. 전부 실천하면 연두 동그라미 + 체크 아이콘으로 바뀜
 * - 색은 밤 · 아침 모두 연두 (Home.module.css 의 --donut). 루틴을 안 고른 줄은 아이콘 없음 (자리는 비워 둠)
 * - 링 바깥 끝(반지름 9 + 두께 절반 2 = 11)과 그림 테두리(12) 사이는 1px 남김
 */
function RoutineDonut({ total, done }: { total: number; done: number }) {
  if (!total) return <span className={styles.planDonut} aria-hidden="true" />
  const R = 9
  const length = 2 * Math.PI * R
  const ratio = Math.min(1, done / total)
  return (
    <span className={styles.planDonut} aria-hidden="true">
      {ratio >= 1 ? (
        <svg width="24" height="24" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="11" className={styles.donutFill} />
          {/* 체크 모양은 예전(22px)과 같고, 커진 만큼 1px씩 옮겨 가운데에 둠 */}
          <path d="m7.6 12.2 3 3 5.8-6" fill="none" className={styles.donutCheck} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="24" height="24" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r={R} fill="none" className={styles.donutTrack} strokeWidth="4" />
          {done > 0 && (
            <circle cx="12" cy="12" r={R} fill="none" className={styles.donutBar} strokeWidth="4" strokeLinecap="round"
              strokeDasharray={`${length * ratio} ${length}`} transform="rotate(-90 12 12)" />
          )}
        </svg>
      )}
    </span>
  )
}

type Popup = 'time' | null

type Props = {
  ratingScore?: number
}

export default function HomePage({ ratingScore }: Props) {
  const navigate = useNavigate()
  function openFromHome(route: string) {
    const direction = route === ROUTES.EMOTION_REPORT ? 'enter-from-left' : 'enter'
    transitionPage(direction, (coverHome) =>
      navigate(route, { state: { slideIn: true, coverHome } }),
    )
  }
  const location = useLocation()
  const [popup, setPopup] = useState<Popup>(null)
  // 취침 루틴의 '밤토리와 대화하기'로 들어오면 채팅창을 바로 엶
  const [chat, setChat] = useState<ChatMode>(() => (location.state?.openChat === true && ratingScore === undefined ? 'voice' : null))
  const nickname = useNickname()
  const plan = useSleepPlan() // 설문 · 설정과 같은 취침/기상 시간 (store/sleepPlan)
  const lastScore = useSleepScore()
  const bedAlert = useBedAlert() // 취침 준비 알림을 켜 뒀는지
  const bedProgress = useRoutineProgress('bed')
  const wakeProgress = useRoutineProgress('wake')
  const mode = useSkyMode(plan)
  const rating = ratingScore !== undefined
  const score = rating ? ratingScore : lastScore.score
  const intro = mode === 'morning' && !rating
  const tutorialSeen = useTutorialSeen()
  // 설정의 '튜토리얼'로 들어왔는지 (state.tutorial). 이때는 이미 봤어도 다시 띄우고, 끝나면 설정으로 돌아감
  const [tutorialFromSettings] = useState(() => location.state?.tutorial === true && ratingScore === undefined)

  // 튜토리얼이 끝났을 때 (건너뛰기 · 시작하기)
  // - 처음 들어온 사람: 봤음으로 저장하고 홈에 그대로
  // - 설정에서 다시 보기를 누른 사람: 바로 전 화면(설정)으로 돌아감
  const finishTutorial = () => {
    setTutorialSeen()
    if (tutorialFromSettings) navigate(-1)
  }

  // 튜토리얼이 밝힐 자리를 재기 위한 참조 (채팅 버튼은 ChatFab 안에 있어서 화면 안에서 클래스로 찾음)
  const pageRef = useRef<HTMLElement>(null)
  const settingsRef = useRef<HTMLButtonElement>(null)
  const reportRef = useRef<HTMLButtonElement>(null)
  const planRef = useRef<HTMLElement>(null)
  // useMemo: 화면이 다시 그려져도 같은 객체 → 튜토리얼이 쓸데없이 다시 재지 않게
  const tutorialTargets = useMemo<TutorialTargets>(() => ({
    chat: () => pageRef.current?.querySelector<HTMLElement>(`.${styles.chatFab}`) ?? null,
    report: () => reportRef.current,
    plan: () => planRef.current,
    settings: () => settingsRef.current,
  }), [])

  // 채팅창을 연 뒤에는 state 를 지워서, 뒤로 왔다가 다시 들어와도 또 열리지 않게
  useEffect(() => {
    if (location.state?.openChat) navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만
  }, [])

  // 홈에 들어오면 서버의 취침 · 기상 시간과 최근 만족도로 갱신 (GET /home). 만족도 시트 뒷배경일 때는 안 함
  useEffect(() => {
    if (!rating) void loadHomeFromServer(lastScore)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면에 들어올 때 한 번만 요청
  }, [])

  const now = new Date()
  const today = `${now.getMonth() + 1}월 ${now.getDate()}일 ${WEEKDAYS[now.getDay()]}요일`
  // 오늘 아침에 매긴 점수면 '어젯밤', 예전 점수면 그 날짜
  const scoreLabel = rating || lastScore.date === toDateKey(now) ? '어젯밤' : formatScoreDate(lastScore.date)
  const duration = formatDuration(fromClock(plan.bed), fromClock(plan.wake))
  const morning = mode === 'morning'

  // 수면 계획 줄 두 개 (아침: 기상 → 취침, 밤: 취침 → 기상). 지금 할 루틴은 글자 색으로만 강조
  const progressText = (p: { total: number; done: number }) =>
    !p.total ? '루틴을 골라주세요.' : p.done >= p.total ? `${p.total}개 모두 완료` : `${p.total}개 중 ${p.done}개 완료`
  const bedRow = {
    key: 'bed', label: '취침', time: plan.bed, name: '취침 루틴', route: ROUTES.ROUTINE_BED, now: !morning, progress: bedProgress,
    sub: !morning ? progressText(bedProgress)
      : [bedProgress.total ? `${bedProgress.total}개` : '', bedAlert ? `${clockBefore(plan.bed, 30)}에 알려드려요.` : ''].filter(Boolean).join(' · ') || '루틴을 골라주세요.',
  }
  const wakeRow = {
    key: 'wake', label: '기상', time: plan.wake, name: '기상 루틴', route: ROUTES.ROUTINE_WAKE, now: morning,
    // 밤에도 오늘(루틴 하루) 실천한 기상 루틴 수를 그대로 보여줌 → 체크하면 밤 홈의 도넛도 바로 바뀜
    // (루틴 하루는 다음 날 기상 1시간 전에 바뀌므로, 아침이 되면 0개부터 다시 시작)
    progress: wakeProgress,
    sub: progressText(wakeProgress),
  }
  const rows = morning ? [wakeRow, bedRow] : [bedRow, wakeRow]

  return (
    <main ref={pageRef} className={`screen ${styles.page} ${morning ? styles.morning : ''} ${rating ? styles.rating : ''}`}>
      {morning ? <MorningSky score={score} intro={intro} /> : <StarSky score={score} twinkle animateBackground={ANIMATE_HOME_NIGHT_SKY} />}
      {/* v4 그레인: 하늘 그림은 그대로, 위에 한 겹 */}
      <div className="grain" aria-hidden="true" />

      <div className={styles.scroll}>
        {/* 맨 위: 날짜 · 설정 / 인사 한 줄 */}
        <header className={styles.top}>
          <div className={styles.dateRow}>
            <span className={styles.date}>{today}</span>
            <button ref={settingsRef} type="button" aria-label="설정" className={styles.iconButton} onClick={() => openFromHome(ROUTES.SETTINGS)}>
              <SettingsIcon size={24} strokeWidth={1.7} />
            </button>
          </div>
          <h1 className={styles.title}>
            {/* 닉네임 길이(2~10자)와 상관없이 항상 '닉네임님,' 뒤에서 줄을 바꿔 두 줄로 보여준다 */}
            {nickname}님,<br />
            {morning ? '좋은 아침이에요.' : '오늘 하루 수고 많았어요.'}
          </h1>
        </header>

        {/* 가운데: 어젯밤 점수 (화면의 주인공 하나) */}
        <section className={styles.scoreArea} aria-label={`${scoreLabel} 수면 만족도`}>
          <p className={styles.scoreLabel}>{scoreLabel} 수면 만족도</p>
          <div className={styles.score}>
            <strong>{rating ? score : <CountUpScore key={`${mode}:${score}`} mode={mode} score={score} />}</strong>
            <span>점</span>
          </div>
          <button ref={reportRef} type="button" className={styles.reportLink} onClick={() => openFromHome(ROUTES.EMOTION_REPORT)}>
            <span className={styles.reportLabel}>리포트 보기</span>
            <span className={styles.reportArrow} aria-hidden="true">
              <ChevronRightIcon size={13} />
              <ChevronRightIcon size={13} />
            </span>
          </button>
        </section>

        {/* 아래: 수면 계획 글래스 띠 (가로 전체, 모서리 없음) */}
        <section ref={planRef} className={styles.plan} aria-label={morning ? '오늘의 수면 계획' : '오늘 밤 수면 계획'}>
          <div className={styles.planHead}>
            <span>{morning ? '오늘의 수면 계획' : '오늘 밤 수면 계획'} · {duration}</span>
            <button type="button" className={styles.planLink} onClick={() => setPopup('time')}>
              시간 변경
            </button>
          </div>
          {rows.map((row) => (
            // 2줄 격자: 1줄 = 이름표 · 루틴 이름, 2줄 = 시각 · 진행 글자 (각 줄을 글자 기준선에 맞춤) + 도넛 + 꺾쇠
            <button key={row.key} type="button" className={styles.planRow} onClick={() => openFromHome(row.route)}>
              <small className={styles.planLabel}>{row.label}</small>
              <b className={`${styles.planName} ${row.now ? styles.planNow : ''}`}>{row.name}</b>
              <strong className={styles.planClock}>{row.time}</strong>
              <span className={styles.planSub}>{row.sub}</span>
              <RoutineDonut total={row.progress.total} done={row.progress.done} />
              <ChevronRightIcon size={20} className={styles.planArrow} />
            </button>
          ))}
        </section>
      </div>

      {!rating && !chat && <ChatFab className={styles.chatFab} onOpen={() => setChat('voice')} />}

      {popup === 'time' && (
        // 설정의 '수면 시간 설정'과 같은 창 (요일별 시간). 저장 값도 설정과 똑같이
        <SleepTimeSheet
          weekdays={plan.wakeDays ?? Array(7).fill(plan.wake)}
          bedDays={plan.bedDays ?? Array(7).fill(plan.bed)}
          selectedDays={plan.selectedDays}
          bed={plan.bed}
          wake={plan.wake}
          onClose={() => setPopup(null)}
          onSave={(bed, wake, wakeDays, bedDays, selectedDays) => {
            setSleepPlan({ bed, wake, wakeDays, bedDays, selectedDays })
            syncSettings() // 서버에도 저장 (PATCH /settings, 대표 취침·기상 시간 + 요일별 시간)
            setPopup(null)
          }}
        />
      )}
      {!rating && <ChatLayer mode={chat} onChange={setChat} />}
      {/* 튜토리얼: 이 기기에서 처음 한 번 + 설정에서 다시 보기를 눌렀을 때 */}
      {!rating && !chat && (!tutorialSeen || tutorialFromSettings) && (
        <HomeTutorial morning={morning} targets={tutorialTargets} onDone={finishTutorial} />
      )}
    </main>
  )
}
