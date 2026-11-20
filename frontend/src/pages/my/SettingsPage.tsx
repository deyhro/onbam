/**
 * [pages/my] 11. 마이페이지 – 설정 화면
 * - 디자인 시트 "app 9 · 마이페이지 – 설정" 기준
 * - 대화 / 수면 / 루틴 / 앱·계정 4개 묶음. 토글 항목, 이동 항목(›), 음량 슬라이더로 구성
 * - '내 밤토리' → 밤토리 4종 선택 팝업(BamtoriSheet), '닉네임' → 닉네임 변경 팝업(NicknameSheet)
 * - '수면 시간 설정' → 통합 시간 설정 팝업(SleepTimeSheet). 저장하면 store/sleepPlan
 *   (취침 30분 전이 되면 취침 전 루틴 화면이 자동으로 뜸)
 * - '백색소음' → 백색소음 선택 팝업(WhiteNoiseSheet), '음량' → 백색소음 음량 (0~100)
 * - '취침 전 루틴' / '기상 루틴' → 각 루틴 화면
 * - '화면 테스트 (임시)' → 1분 뒤 실제 알람 / 1분 뒤 취침 알림 / 기상 알람 화면만 보기 (앱에서 흐름 확인용, SHOW_TEST_MENU)
 * - '기상 알람' 토글 → 켜면 매일 기상 시간에 잠금 화면 위로 알람 (휴대폰 앱에서만, store/wakeAlarm)
 * - '취침 알림' 토글 → 켜면 매일 취침 30분 전 상태바 알림 (휴대폰 앱에서만, store/bedAlert)
 * - '로그아웃' → 로그인/회원가입 화면 (뒤로 가기로 돌아오지 않도록 replace)
 * - 왼쪽 위 '뒤로' → 이전 화면
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from '../../components/common/icons'
import Toggle from '../../components/common/Toggle'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import { clearAccessToken } from '../../features/auth/tokenStorage'
import BamtoriSheet from '../../features/onboarding/components/BamtoriSheet'
import SleepTimeSheet from '../../features/onboarding/components/SleepTimeSheet'
import NicknameSheet from '../../features/settings/components/NicknameSheet'
import { logout as logoutAccount } from '../../features/auth/api'
import { loadSettingsFromServer, syncNickname, syncSettings } from '../../features/settings/api'
import WhiteNoiseSheet from '../../features/settings/components/WhiteNoiseSheet'
import { getWhiteNoise, saveWhiteNoise } from '../../features/settings/whiteNoise'
import { getSoundVolume, setSoundVolume, playSleepSound, pauseSleepSound, resumeSleepSound, useSleepSoundState } from '../../features/settings/sleepSoundAudio'
import SleepSoundTimerSheet from '../../features/settings/components/SleepSoundTimerSheet'
import { getSoundTimer, saveSoundTimer, SOUND_TIMERS } from '../../features/settings/sleepSoundTimer'
import { setBamtori, useBamtori } from '../../store/bamtori'
import { getBedAlert, setBedAlert } from '../../store/bedAlert'
import { setNickname as saveNickname, useNickname } from '../../store/nickname'
import { formatClockKo, setSleepPlan, useSleepPlan } from '../../store/sleepPlan'
import { testBedReminderIn } from '../../native/notifications'
import { testWakeAlarmIn } from '../../native/wakeAlarm'
import { getWakeAlarmOn, setWakeAlarmOn } from '../../store/wakeAlarm'
import styles from './My.module.css'

// 앱에서 화면 흐름을 확인하기 위한 임시 메뉴 (출시 전 false 로 바꾸거나 묶음째 삭제)
// TODO: 실제 기상 알람(native) 연결 후 삭제
const SHOW_TEST_MENU = true

type ToggleKey = 'bedAlert' | 'wakeAlarm'
type Popup = 'bamtori' | 'nickname' | 'noise' | 'time' | 'soundTimer' | null

type Row =
  | { kind: 'toggle'; label: string; sub?: string; toggle: ToggleKey }
  | { kind: 'link'; label: string; sub?: string; value?: string; onClick?: () => void }
  | { kind: 'volume'; label: string }
  | { kind: 'sound'; label: string; sub: string }

export default function SettingsPage() {
  const navigate = useNavigate()
  const bamtori = useBamtori() // 고른 밤토리 (store/bamtori, 챗봇·수면 만족도 시트와 같은 값)
  // TODO: store/ 와 연결
  const nickname = useNickname()
  const plan = useSleepPlan() // 취침/기상 시간 (store/sleepPlan, 메인 홈·설문과 같은 값)
  const bed = plan.bedDays?.[0] ?? plan.bed
  const wake = plan.wakeDays?.[0] ?? plan.wake
  const hasDailyTimes = plan.bedDays?.some(time => time !== bed) || plan.wakeDays?.some(time => time !== wake)
  const sleepTimeSummary = hasDailyTimes
    ? '요일별 수면 시간 설정됨'
    : `취침 ${formatClockKo(bed)} · 기상 ${formatClockKo(wake)}`
  const [noise, setNoise] = useState(getWhiteNoise)
  const [volume, setVolume] = useState(getSoundVolume)
  const [soundTimer, setSoundTimer] = useState(getSoundTimer)
  const playback = useSleepSoundState()
  const [popup, setPopup] = useState<Popup>(null)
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

  // 로그아웃 : 토큰 삭제 → 기상 알람·취침 알림은 WakeAlarmSync / BedtimeNotification 이 자동 취소
  const logout = () => {
    clearAccessToken()
  // 화면에 들어오면 서버 설정을 받아 기기 값에 반영 (다른 폰에서 바꾼 설정도 보이도록)
  useEffect(() => {
    let cancelled = false
    void loadSettingsFromServer().then((settings) => {
      if (cancelled || !settings) return
      setVolume(getSoundVolume())
      setOn({ bedAlert: getBedAlert(), wakeAlarm: getWakeAlarmOn() })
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
        { kind: 'toggle', label: '취침 준비 알림', sub: '취침 30분 전에 알려드려요', toggle: 'bedAlert' },
        { kind: 'toggle', label: '기상 알람', toggle: 'wakeAlarm' },
        { kind: 'sound', label: '수면 사운드', sub: '수면모드에서 틀어 줄 소리' },
        { kind: 'volume', label: '음량' },
        { kind: 'link', label: '자동 종료 타이머', sub: '설정한 시간이 지나면 소리가 꺼져요', value: SOUND_TIMERS.find((item) => item.minutes === soundTimer)?.summary, onClick: () => setPopup('soundTimer') },
      ],
    },
    {
      title: '루틴',
      rows: [
        { kind: 'link', label: '취침 전 루틴', onClick: () => navigate(ROUTES.ROUTINE_BED, { state: { manageRoutines: true } }) },
        { kind: 'link', label: '기상 루틴', onClick: () => navigate(ROUTES.ROUTINE_WAKE, { state: { manageRoutines: true } }) },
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
                sub: '누른 뒤 화면을 끄고 기다리면 잠금 화면 위로 울려요',
                onClick: () => void testWakeAlarmIn(1),
              },
              {
                kind: 'link' as const,
                label: '1분 뒤 취침 알림 받아 보기',
                sub: '누른 뒤 앱을 닫고 기다리면 상태바에 알림이 와요',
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
            ],
          },
        ]
      : []),
    {
      title: '앱·계정',
      rows: [
        { kind: 'link', label: '로그아웃', onClick: logout },
        { kind: 'link', label: '회원탈퇴', onClick: () => navigate(ROUTES.ACCOUNT_WITHDRAWAL, { state: { fromSettings: true } }) },
      ],
    },
  ]

  return (
    <main className={`screen ${styles.settingsPage}`}>
      <div className={styles.settingsHeader}>
        <button type="button" aria-label="뒤로" className={styles.back} onClick={() => navigate(-1)}>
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
                if (row.kind === 'sound') {
                  const active = playback.sound === noise
                  const playing = active && playback.status === 'playing'
                  return <div key={row.label} className={styles.row}>
                    <button type="button" className={styles.soundChoice} onClick={() => setPopup('noise')}>
                      <div className={styles.rowText}>
                        <span className={styles.rowLabel}>{row.label}</span>
                        <span className={styles.rowSub}>{row.sub}</span>
                      </div>
                      <span className={`${styles.rowValue} ${styles.soundName}`} title={noise}>{noise === '끄기' ? '사용 안 함' : noise}</span>
                      <ChevronRightIcon size={16} className={styles.rowArrow} />
                    </button>
                    <button type="button" className={styles.soundPlay}
                      disabled={noise === '끄기' || Boolean(playback.previewSound) || playback.status === 'loading'}
                      aria-label={playing ? '수면 사운드 일시정지' : '선택한 수면 사운드 재생'}
                      onClick={() => {
                        if (playing) void pauseSleepSound()
                        else if (active && playback.status === 'paused') void resumeSleepSound()
                        else void playSleepSound(noise)
                      }}>
                      {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
                    </button>
                  </div>
                }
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
                if (row.kind === 'volume') {
                  const disabled = noise === '끄기'
                  return (
                    <div key={row.label} className={styles.row}>
                      <label htmlFor="noiseVolume" className={styles.rowLabel}>
                        {row.label}
                      </label>
                      <input
                        id="noiseVolume"
                        type="range"
                        min={0}
                        max={100}
                        value={volume}
                        disabled={disabled}
                        className={styles.volume}
                        onChange={(e) => {
                          const next = Number(e.target.value)
                          setVolume(next)
                          setSoundVolume(next)
                          syncSettings() // 움직임이 멈추면 한 번만 서버에 저장
                        }}
                      />
                      <span className={styles.rowValue} aria-hidden="true">
                        {volume}
                      </span>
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
            void syncNickname(n) // PATCH /api/users/{userId} (서버에 아직 없으면 기기에만 저장)
            setPopup(null)
          }}
        />
      )}
      {popup === 'time' && (
        <SleepTimeSheet
          weekdays={plan.wakeDays ?? Array(7).fill(plan.wake)}
          bedDays={plan.bedDays ?? Array(7).fill(plan.bed)}
          selectedDays={plan.selectedDays}
          exceptions={plan.exceptions}
          bed={plan.bed}
          wake={plan.wake}
          onClose={() => setPopup(null)}
          onSave={(bed, wake, wakeDays, bedDays, selectedDays, exceptions) => {
            setSleepPlan({ bed, wake, wakeDays, bedDays, selectedDays, exceptions })
            syncSettings() // 서버에는 대표 취침·기상 시간만 저장 (요일별 시간은 받을 필드가 없음)
            setPopup(null)
          }}
        />
      )}
      {popup === 'soundTimer' && (
        <SleepSoundTimerSheet
          value={soundTimer}
          onClose={() => setPopup(null)}
          onSave={(minutes) => {
            saveSoundTimer(minutes)
            setSoundTimer(minutes)
            setPopup(null)
          }}
        />
      )}
      {popup === 'noise' && (
        <WhiteNoiseSheet
          value={noise}
          onClose={() => setPopup(null)}
          onSave={(n) => {
            saveWhiteNoise(n)
            setNoise(n)
            setPopup(null)
          }}
        />
      )}
    </main>
  )
}
