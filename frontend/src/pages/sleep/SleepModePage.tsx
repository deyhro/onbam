/**
 * [pages/sleep] 8. 수면모드 화면
 * - 디자인 시트 v3 "수면모드" + v4 그레인
 * - 밤에 쓰는 화면이라 라이트/다크 모드와 상관없이 항상 어두운 색 (--night-... 변수)
 * - 화면의 주인공: 지금 시각 ('23:42' 24시간 표기, 가는 굵기로 크게. 분이 바뀔 때마다 갱신)
 * - 그 아래 기상 알람 시각 (store/sleepPlan), 화면 아래 수면 사운드 플레이어 (카드 없이 줄과 얇은 선)
 *   · 재생/일시정지: 실제 소리가 멈췄다가 이어짐. 자동 종료 남은 시간도 멈춘 동안은 그대로
 *   · 자동 종료: 안드로이드 앱에서는 소리를 내는 서비스가 직접 시간을 세서 화면이 꺼져 있어도 이어지고,
 *     시간이 다 되면 소리가 꺼짐 (android/.../sound/SleepSoundService). 화면은 1초마다 남은 시간을 받아 보여줌
 * - '수면모드 끄기' → 메인 홈
 * - TODO: 호흡 측정은 native/ 에 연결
 */
import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { transitionPage } from '../../app/pageTransition'
import { ROUTES } from '../../constants/routes'
import { endRestSession, startSleepMode } from '../../features/sleep/api'
import SleepSoundPlayer from '../../features/settings/components/SleepSoundPlayer'
import WhiteNoiseSheet from '../../features/settings/components/WhiteNoiseSheet'
import { getSleepSoundState, playSleepSound, stopSleepSound } from '../../features/settings/sleepSoundAudio'
import { getSoundTimer, saveSoundTimer, type SoundTimer } from '../../features/settings/sleepSoundTimer'
import { getWhiteNoise, saveWhiteNoise, type WhiteNoise } from '../../features/settings/whiteNoise'
import { useSleepPlan } from '../../store/sleepPlan'
import styles from './Sleep.module.css'

/** 지금 시각 (다음 분이 시작되는 순간마다 다시 그림) */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let timer = 0
    const tick = () => {
      const date = new Date()
      setNow(date)
      timer = window.setTimeout(tick, 60_000 - (date.getSeconds() * 1000 + date.getMilliseconds()))
    }
    timer = window.setTimeout(tick, 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()))
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 처음 한 번만 타이머 시작 (이후는 tick 이 다음 분을 예약)
  }, [])
  return now
}

export default function SleepModePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const navigationType = useNavigationType()
  const fromChat = navigationType === 'PUSH' && location.state?.fromChat === true
  const coverPreviousPage = fromChat && location.state?.coverPreviousPage === true
  const now = useNow()
  const plan = useSleepPlan() // 기상 알람 시각
  const [sound, setSound] = useState(getWhiteNoise)
  const [timer, setTimer] = useState(getSoundTimer)
  const [soundSheet, setSoundSheet] = useState(false)

  useEffect(() => {
    void playSleepSound(getWhiteNoise(), true)
    return stopSleepSound
  }, [])

  const saveSound = (nextSound: WhiteNoise, nextTimer: SoundTimer) => {
    saveWhiteNoise(nextSound)
    saveSoundTimer(nextTimer)
    setSound(nextSound)
    setTimer(nextTimer)
    setSoundSheet(false)
    if (nextSound === sound && nextTimer === timer) return
    if (nextSound !== '끄기' && getSleepSoundState().status === 'playing') {
      void playSleepSound(nextSound)
    } else stopSleepSound()
  }
  // 24시간 표기 ('23:42')
  const hours = String(now.getHours()).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')

  // 수면모드에 들어오면 서버에 하룻밤 기록·휴식모드 기록을 만듦 (명세 API, 서버에 없으면 넘어감)
  useEffect(() => {
    void startSleepMode()
  }, [])

  // '수면모드 끄기': 휴식모드 끝난 시각을 저장하고 홈으로
  const turnOff = () => {
    transitionPage('fade-out', () => {
      void endRestSession()
      navigate(ROUTES.HOME)
    })
  }

  return (
    <main
      className={`screen ${styles.night} ${styles.sleepMode} ${fromChat && !coverPreviousPage ? 'page-fade-in' : ''}`}
      data-page-exit
      data-home-cover={coverPreviousPage || undefined}
    >
      {/* v4 그레인: 밤 바탕 위에 한 겹 */}
      <div className="grain" aria-hidden="true" />
      <div className={styles.badge}>
        <span className={styles.badgeDot} aria-hidden="true" />
        수면모드
      </div>

      {/* 화면의 주인공: 지금 시각 (기상 알람 화면과 같은 크기) */}
      <section className={styles.clockArea} aria-label="현재 시각">
        <time className={styles.clock} dateTime={now.toISOString()} aria-label={`현재 시각 ${now.getHours()}시 ${minutes}분`}>
          {hours}<span className={styles.colon}>:</span>{minutes}
        </time>
        <span className={styles.clockSub}>기상 알람 {plan.wake}</span>
      </section>

      {/* 수면 사운드 플레이어: 카드 없이 줄과 얇은 선 */}
      <div className={styles.soundArea}>
        <SleepSoundPlayer sound={sound} timer={timer} onChange={() => setSoundSheet(true)} />
      </div>

      <button type="button" className={styles.offButton} onClick={turnOff}>
        수면모드 끄기
      </button>
      {soundSheet && (
        <WhiteNoiseSheet value={sound} timer={timer} onSave={saveSound} onClose={() => setSoundSheet(false)} />
      )}
    </main>
  )
}
