/**
 * [pages/my] 11. 마이페이지 – 설정 화면
 * - 디자인 시트 "app 9 · 마이페이지 – 설정" 기준
 * - 대화 / 수면 / 루틴 / 앱·계정 4개 묶음. 토글 항목, 이동 항목(›)으로 구성
 * - '내 밤토리' → 밤토리 4종 선택 팝업(BamtoriSheet), '닉네임' → 닉네임 변경 팝업(NicknameSheet)
 * - '수면 시간 설정' → 통합 시간 설정 팝업(SleepTimeSheet). 저장하면 store/sleepPlan
 *   (취침 30분 전이 되면 취침 전 루틴 화면이 자동으로 뜸)
 * - '수면 사운드' → 사운드 및 자동 종료 타이머 선택 팝업(WhiteNoiseSheet)
 * - '취침 전 루틴' / '기상 루틴' → 각 루틴 화면
 * - '화면 테스트 (임시)' → 1분 뒤 실제 알람 / 1분 뒤 취침 알림 / 기상 알람 화면만 보기 (앱에서 흐름 확인용, SHOW_TEST_MENU)
 * - '기상 알람' 꺾쇠 → 아래 시트에서 알람 켜기 토글 + 알람음 고르기 (켜면 매일 기상 시간에 잠금 화면 위로 알람, 휴대폰 앱에서만, store/wakeAlarm)
 * - '취침 알림' 토글 → 켜면 매일 취침 30분 전 상태바 알림 (휴대폰 앱에서만, store/bedAlert)
 * - '튜토리얼' → 홈에서 튜토리얼을 다시 보여 줌. 끝나면(건너뛰기 · 시작하기) 이 설정 화면으로 돌아옴
 * - '로그아웃' → 로그인/회원가입 화면 (뒤로 가기로 돌아오지 않도록 replace)
 * - 왼쪽 위 '뒤로' → 이전 화면
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { transitionPage } from '../../app/pageTransition'
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/common/icons'
import Toggle from '../../components/common/Toggle'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import BamtoriSheet from '../../features/onboarding/components/BamtoriSheet'
import { TEST_STATE } from '../../features/onboarding/testMode'
import SleepTimeSheet from '../../features/onboarding/components/SleepTimeSheet'
import NicknameSheet from '../../features/settings/components/NicknameSheet'
import { logout as logoutAccount } from '../../features/auth/api'
import { getUserId } from '../../features/auth/tokenStorage'
import { loadSettingsFromServer, syncNickname, syncSettings } from '../../features/settings/api'
import WhiteNoiseSheet from '../../features/settings/components/WhiteNoiseSheet'
import WakeAlarmSheet from '../../features/settings/components/WakeAlarmSheet'
import { getWhiteNoise, saveWhiteNoise } from '../../features/settings/whiteNoise'
import { getSoundTimer, saveSoundTimer, SOUND_TIMERS } from '../../features/settings/sleepSoundTimer'
import { setBamtori, useBamtori } from '../../store/bamtori'
import { getBedAlert, setBedAlert } from '../../store/bedAlert'
import { setNickname as saveNickname, useNickname } from '../../store/nickname'
import { formatClockKo, setSleepPlan, useSleepPlan } from '../../store/sleepPlan'
import { testBedReminderIn } from '../../native/notifications'
import { getAlarmSound, getAlarmSounds, testWakeAlarmIn } from '../../native/wakeAlarm'
import { getWakeAlarmOn, setWakeAlarmOn } from '../../store/wakeAlarm'
import styles from './My.module.css'

// 앱에서 화면 흐름을 확인하기 위한 임시 메뉴 (출시 전 false 로 바꾸거나 묶음째 삭제)
// TODO: 실제 기상 알람(native) 연결 후 삭제
const SHOW_TEST_MENU = true

const DEFAULT_ALARM_SOUND = '기본 알람음'
/** 설정 행에 보여줄 알람음 이름: 20자까지, 넘으면 ... */
function shortenName(name: string, max = 20) {
  const chars = Array.from(name)
  return chars.length > max ? `${chars.slice(0, max).join('')}...` : name
}

type ToggleKey = 'bedAlert' | 'wakeAlarm'
type Popup = 'bamtori' | 'nickname' | 'noise' | 'time' | 'wake' | null

type Row =
  | { kind: 'toggle'; label: string; sub?: string; toggle: ToggleKey }
  | { kind: 'link'; label: string; sub?: string; value?: string; onClick?: () => void }

export default function SettingsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const navigationType = useNavigationType()
  const slideIn = navigationType === 'PUSH' && location.state?.slideIn === true
  const coverHome = slideIn && location.state?.coverHome === true
  function openRoutine(route: string) {
    transitionPage('enter', (coverHome) =>
      navigate(route, { state: { manageRoutines: true, slideIn: true, coverHome } }),
    )
  }
  const bamtori = useBamtori() // 고른 밤토리 (store/bamtori, 챗봇·수면 만족도 시트와 같은 값)
  const nickname = useNickname()
  const plan = useSleepPlan() // 취침/기상 시간 (store/sleepPlan, 메인 홈·설문과 같은 값)
  const bed = plan.bedDays?.[0] ?? plan.bed
  const wake = plan.wakeDays?.[0] ?? plan.wake
  const hasDailyTimes = plan.bedDays?.some(time => time !== bed) || plan.wakeDays?.some(time => time !== wake)
  const sleepTimeSummary = hasDailyTimes
    ? '요일별 수면 시간 설정됨'
    : `취침 ${formatClockKo(bed)} · 기상 ${formatClockKo(wake)}`
  const [noise, setNoise] = useState(getWhiteNoise)
  const [soundTimer, setSoundTimer] = useState(getSoundTimer)
  const timerLabel = SOUND_TIMERS.find((item) => item.minutes === soundTimer)?.label
  const [popup, setPopup] = useState<Popup>(null)
  // 지금 고른 기상 알람음 이름 (휴대폰 목록에서 찾음). 알람음 시트를 닫을 때, 서버 설정을 받았을 때 다시 읽음
  const [settingsLoaded, setSettingsLoaded] = useState(false)
  const [alarmSoundName, setAlarmSoundName] = useState(DEFAULT_ALARM_SOUND)
  useEffect(() => {
    let cancelled = false
    void Promise.all([getAlarmSounds(), getAlarmSound()]).then(([list, uri]) => {
      if (cancelled) return
      setAlarmSoundName(list.find((sound) => sound.uri === uri)?.title ?? DEFAULT_ALARM_SOUND)
    })
    return () => {
      cancelled = true
    }
  }, [popup, settingsLoaded])
  const [on, setOn] = useState<Record<ToggleKey, boolean>>({
    bedAlert: getBedAlert(), // store/bedAlert (켜면 매일 취침 30분 전 상태바 알림)
    wakeAlarm: getWakeAlarmOn(), // store/wakeAlarm (켜면 매일 기상 시간에 알람)
  })

  const change = (key: ToggleKey, next: boolean) => {
    setOn((prev) => ({ ...prev, [key]: next }))
    if (key === 'wakeAlarm') setWakeAlarmOn(next) // 알람 예약/취소는 features/sleep/WakeAlarmSync 가 처리
    if (key === 'bedAlert') setBedAlert(next) // 알림 예약/취소는 features/routine/BedtimeNotification 이 처리
    syncSettings() // 서버에도 저장 (PATCH /settings)
  }

  // 화면에 들어오면 서버 설정을 받아 기기 값에 반영 (다른 폰에서 바꾼 설정도 보이도록)
  useEffect(() => {
    let cancelled = false
    void loadSettingsFromServer().then((settings) => {
      if (cancelled || !settings || settings.userId !== getUserId()) return
      setOn({ bedAlert: getBedAlert(), wakeAlarm: getWakeAlarmOn() })
      setNoise(getWhiteNoise()) // 서버에서 받은 수면 사운드가 반영됐을 수 있으니 화면도 갱신
      setSettingsLoaded(true) // 기상 알람음 이름도 다시 읽음
    })
    return () => {
      cancelled = true
    }
  }, [])

  // 로그아웃: 기기 토큰을 지우고 로그인 화면으로 (다음 실행 때 자동 로그인 안 됨)
  const logout = () => {
    logoutAccount()
    navigate(ROUTES.LOGIN, { replace: true })
  }

  const sections: { title: string; rows: Row[] }[] = [
    {
      title: '대화',
      rows: [
        { kind: 'link', label: '내 밤토리', value: BAMTORI_BY_ID[bamtori].name, onClick: () => setPopup('bamtori') },
        { kind: 'link', label: '닉네임', value: nickname, onClick: () => setPopup('nickname') },
      ],
    },
    {
      title: '수면',
      rows: [
        { kind: 'link', label: '수면 시간 설정', sub: sleepTimeSummary, onClick: () => setPopup('time') },
        { kind: 'toggle', label: '취침 준비 알림', sub: '취침 30분 전에 알려드려요.', toggle: 'bedAlert' },
        { kind: 'link', label: '기상 알람', sub: `${on.wakeAlarm ? '켜짐' : '꺼짐'} · ${shortenName(alarmSoundName)}`, onClick: () => setPopup('wake') },
        { kind: 'link', label: '수면 사운드', sub: `${noise === '끄기' ? '사용 안 함' : noise} · ${timerLabel}`, onClick: () => setPopup('noise') },
      ],
    },
    {
      title: '루틴',
      rows: [
        { kind: 'link', label: '취침 전 루틴', onClick: () => openRoutine(ROUTES.ROUTINE_BED) },
        { kind: 'link', label: '기상 루틴', onClick: () => openRoutine(ROUTES.ROUTINE_WAKE) },
      ],
    },
    ...(SHOW_TEST_MENU
      ? [
          {
            title: '화면 테스트 (임시)',
            rows: [
              {
                kind: 'link' as const,
                label: '1분 뒤 실제 알람 울려 보기',
                sub: '누른 뒤 화면을 끄고 기다리면 잠금 화면 위로 울려요.',
                onClick: () => void testWakeAlarmIn(1),
              },
              {
                kind: 'link' as const,
                label: '1분 뒤 취침 알림 받아 보기',
                sub: '누른 뒤 앱을 닫고 기다리면 상태바에 알림이 와요.',
                onClick: async () => {
                  const ok = await testBedReminderIn(1)
                  window.alert(
                    ok
                      ? '1분 뒤에 취침 알림이 와요. 앱을 닫고 기다려 보세요.'
                      : '알림이 꺼져 있어요. 휴대폰 설정 → 애플리케이션 → ONBAM → 알림을 켜 주세요.',
                  )
                },
              },
              {
                kind: 'link' as const,
                label: '기상 알람 화면만 보기',
                sub: '알람 끄기 → 수면 만족도 → 기상 루틴',
                onClick: () => navigate(ROUTES.WAKE_ALARM),
              },
              // 가입할 때 보는 약관 동의 화면 그대로 (테스트: 저장 없이 '동의하고 계속하기' → 설정)
              {
                kind: 'link' as const,
                label: '약관 동의 화면',
                sub: '필수 항목 체크 → 동의하면 설정으로',
                onClick: () => navigate(ROUTES.CONSENT, { state: TEST_STATE }),
              },
              // 초기설정 1/4 → 2/4 → 3/4 → 4/4 순서대로 (테스트: 아무것도 저장하지 않고, 4/4 '시작하기' → 설정)
              {
                kind: 'link' as const,
                label: '초기설정 화면',
                sub: '1/4 밤토리 → 2/4 시간 → 3/4 닉네임 → 4/4 사용법 → 설정',
                onClick: () => navigate(ROUTES.BAMTORI_SELECT, { state: TEST_STATE }),
              },
            ],
          },
        ]
      : []),
    {
      title: '앱·계정',
      rows: [
        // 튜토리얼 다시 보기: 홈 위에 튜토리얼을 띄움 → 끝나면 이 설정 화면으로 돌아옴 (HomePage 의 state.tutorial)
        { kind: 'link', label: '튜토리얼', onClick: () => navigate(ROUTES.HOME, { state: { tutorial: true } }) },
        // 서비스 이용약관 전문 (약관 동의 화면의 세부 내용을 '보기 전용'으로)
        { kind: 'link', label: '서비스 이용약관', onClick: () => navigate(`${ROUTES.CONSENT}?doc=terms`, { state: { readOnly: true } }) },
        { kind: 'link', label: '로그아웃', onClick: logout },
        { kind: 'link', label: '회원탈퇴', onClick: () => navigate(ROUTES.ACCOUNT_WITHDRAWAL, { state: { fromSettings: true } }) },
      ],
    },
  ]

  function goBack() {
    transitionPage('exit', () => {
      if (window.history.state?.idx > 0) navigate(-1)
      else navigate(ROUTES.HOME, { replace: true })
    })
  }

  const page = (
    <main className={`screen ${styles.settingsPage}`} data-page-exit data-home-cover={coverHome || undefined}>
      <div className={styles.settingsHeader}>
        <button type="button" aria-label="뒤로" className={styles.back} onClick={goBack}>
          <ChevronLeftIcon size={20} />
        </button>
        <h1 className={styles.settingsTitle}>설정</h1>
      </div>

      <div className={styles.settingsScroll}>
        {sections.map((sec) => (
          <div key={sec.title} className={styles.section}>
            <span className={styles.sectionTitle}>{sec.title}</span>
            <div className={styles.sectionBox}>
              {sec.rows.map((row) => {
                if (row.kind === 'toggle') {
                  return (
                    <div key={row.label} className={styles.row}>
                      <div className={styles.rowText}>
                        <span className={styles.rowLabel}>{row.label}</span>
                        {row.sub && <span className={styles.rowSub}>{row.sub}</span>}
                      </div>
                      <Toggle label={row.label} checked={on[row.toggle]} onChange={(v) => change(row.toggle, v)} />
                    </div>
                  )
                }
                return (
                  <button key={row.label} type="button" className={`${styles.row} ${styles.rowButton}`} onClick={row.onClick}>
                    <div className={styles.rowText}>
                      <span className={styles.rowLabel}>{row.label}</span>
                      {row.sub && <span className={styles.rowSub}>{row.sub}</span>}
                    </div>
                    {row.value && <span className={styles.rowValue}>{row.value}</span>}
                    <ChevronRightIcon size={16} className={styles.rowArrow} />
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {popup === 'bamtori' && (
        <BamtoriSheet
          value={bamtori}
          onClose={() => setPopup(null)}
          onSave={(id) => {
            setBamtori(id)
            syncSettings()
            setPopup(null)
          }}
        />
      )}
      {popup === 'nickname' && (
        <NicknameSheet
          value={nickname}
          onClose={() => setPopup(null)}
          onSave={(n) => {
            saveNickname(n)
            void syncNickname(n)
            setPopup(null)
          }}
        />
      )}
      {popup === 'time' && (
        <SleepTimeSheet
          weekdays={plan.wakeDays ?? Array(7).fill(plan.wake)}
          bedDays={plan.bedDays ?? Array(7).fill(plan.bed)}
          selectedDays={plan.selectedDays}
          bed={plan.bed}
          wake={plan.wake}
          onClose={() => setPopup(null)}
          onSave={(bed, wake, wakeDays, bedDays, selectedDays) => {
            setSleepPlan({ bed, wake, wakeDays, bedDays, selectedDays })
            syncSettings() // 서버에도 저장 (대표 취침·기상 시간 + 요일별 시간, 편집용 고른 요일은 기기에만)
            setPopup(null)
          }}
        />
      )}
      {popup === 'wake' && (
        <WakeAlarmSheet
          on={on.wakeAlarm}
          onToggle={(v) => change('wakeAlarm', v)}
          onSaved={syncSettings} // 알람음 이름을 서버에도 저장
          onClose={() => setPopup(null)}
        />
      )}
      {popup === 'noise' && (
        <WhiteNoiseSheet
          value={noise}
          timer={soundTimer}
          onClose={() => setPopup(null)}
          onSave={(n, minutes) => {
            saveWhiteNoise(n)
            saveSoundTimer(minutes)
            setNoise(n)
            setSoundTimer(minutes)
            setPopup(null)
            syncSettings() // 수면 사운드를 서버에도 저장 (코드 S001~S006, 끄기는 보내지 않음)
          }}
        />
      )}
    </main>
  )
  return slideIn && !coverHome ? <div className="page-slide-viewport">{page}</div> : page
}
