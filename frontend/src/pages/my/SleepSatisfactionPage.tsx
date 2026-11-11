/**
 * [pages/my] 10. 마이페이지 – 수면 만족도 (수면 리포트) 화면
 * - 디자인 시트 "app 8 · 마이페이지 – 수면 리포트" 기준
 * - 어젯밤 수면 만족도 점수(원형 그래프), 점수 구성(수면 시간/호흡 안정/아침 만족도),
 *   이번 주 7일간 만족도 추이 막대그래프
 * - 하단 탭 대신 떠 있는 채팅 버튼(끌어서 이동 가능) → 음성 대화 시트 → 키보드 버튼 → 텍스트 대화
 * - 화면 이동: '감정' 탭 → 감정 리포트, 톱니바퀴 → 설정
 * - 하단 탭 대신 떠 있는 채팅 버튼(끌어서 이동 가능) → 음성 대화 시트 → 키보드 버튼 → 텍스트 대화
 * - 화면 이동: '감정' 탭 → 감정 리포트, 톱니바퀴 → 설정
 * - 지금은 디자인 시트의 예시 데이터 (TODO: 서버 데이터로 교체)
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '../../constants/routes'
import ChatFab from '../../features/chat/components/ChatFab'
import VoiceChatSheet from '../../features/chat/components/VoiceChatSheet'
import { ReportTabs } from '../../features/report/components/ReportHeader'
import styles from './My.module.css'

const LAST_NIGHT = {
  score: 82,
  date: '11월 6일',
  summary: '꽤 잘 잤어요',
  time: '오후 11:48 – 오전 7:00 · 7시간 12분',
}

const PARTS = [
  { label: '수면 시간', score: 35, max: 40, note: '7시간 12분 · 목표 7시간 이상' },
  { label: '호흡 안정', score: 25, max: 30, note: '무호흡 의심 소리 2회 감지 · −5점' },
  { label: '아침 만족도', score: 22, max: 30, note: '기상 후 설문 · “개운한 편이에요”' },
]

const WEEK = [
  { day: '월', score: 68, hours: '6.4h' },
  { day: '화', score: 71, hours: '6.8h' },
  { day: '수', score: 58, hours: '5.6h' },
  { day: '목', score: 76, hours: '7.0h' },
  { day: '금', score: 79, hours: '7.3h' },
  { day: '토', score: 84, hours: '8.1h' },
  { day: '일', score: 82, hours: '7.2h' },
]

export default function SleepSatisfactionPage() {
  const navigate = useNavigate()
  const [chatOpen, setChatOpen] = useState(false)
  const weekAvg = Math.round(WEEK.reduce((a, d) => a + d.score, 0) / WEEK.length)

  return (
    <main className={`screen ${styles.page}`}>
      <div className={styles.scroll}>
        <ReportTabs
          active="sleep"
          onChange={(tab) => tab === 'emotion' && navigate(ROUTES.EMOTION_REPORT)}
          onSettings={() => navigate(ROUTES.SETTINGS)}
        />

        <div className={`${styles.card} ${styles.scoreCard}`}>
          <div
            role="img"
            aria-label={`어젯밤 수면 만족도 ${LAST_NIGHT.score}점`}
            className={styles.ring}
            style={{
              background: `conic-gradient(var(--color-report-fill) 0 ${LAST_NIGHT.score}%, var(--color-report-track) ${LAST_NIGHT.score}% 100%)`,
            }}
          >
            <div className={styles.ringInner}>
              <strong>{LAST_NIGHT.score}</strong>
              <span>점</span>
            </div>
          </div>
          <div className={styles.scoreText}>
            <span className={styles.muted12}>어젯밤 수면 만족도 · {LAST_NIGHT.date}</span>
            <span className={styles.scoreSummary}>{LAST_NIGHT.summary}</span>
            <span className={styles.muted12}>{LAST_NIGHT.time}</span>
          </div>
        </div>

        <div className={`${styles.card} ${styles.partsCard}`}>
          <span className={styles.cardTitle}>점수 구성</span>
          {PARTS.map((p) => (
            <div key={p.label} className={styles.part}>
              <div className={styles.partHead}>
                <span className={styles.partLabel}>{p.label}</span>
                <span className={styles.partScore}>
                  {p.score}
                  <span> / {p.max}</span>
                </span>
              </div>
              <div className={styles.partTrack} aria-hidden="true">
                <div className={styles.partFill} style={{ width: `${Math.round((p.score / p.max) * 100)}%` }} />
              </div>
              <span className={styles.caption}>{p.note}</span>
            </div>
          ))}
        </div>

        <div className={`${styles.card} ${styles.partsCard}`}>
          <div className={styles.trendHead}>
            <span className={styles.cardTitle}>이번 주 만족도 추이</span>
            <span className={styles.muted12}>평균 {weekAvg}점</span>
          </div>
          <div
            role="img"
            aria-label={`최근 7일 수면 만족도: ${WEEK.map((d) => `${d.day} ${d.score}`).join(', ')}점`}
            className={styles.trend}
          >
            {WEEK.map((d, i) => {
              const today = i === WEEK.length - 1
              return (
                <div key={d.day} className={styles.trendCol} aria-hidden="true">
                  <span className={`${styles.trendValue} ${today ? styles.trendToday : ''}`}>{d.score}</span>
                  <div
                    className={styles.trendBar}
                    style={{
                      height: Math.round(d.score * 0.45),
                      background: today ? 'var(--color-report-fill)' : 'var(--color-chart-bar)',
                    }}
                  />
                  <span className={styles.trendDay}>{d.day}</span>
                  <span className={styles.trendHours}>{d.hours}</span>
                </div>
              )
            })}
          </div>
        </div>

        <span className={styles.footnote}>
          수면 시간은 화면이 꺼지고 30분 뒤부터 알람을 끌 때까지 재요. 중간에 화면을 켜면 다시 재요.
        </span>
      </div>

      {!chatOpen && <ChatFab onOpen={() => setChatOpen(true)} />}
      {chatOpen && <VoiceChatSheet onClose={() => setChatOpen(false)} onSwitchToText={() => navigate(ROUTES.TEXT_CHAT)} />}
    </main>
  )
}
