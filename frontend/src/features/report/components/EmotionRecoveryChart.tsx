/**
 * [features/report/components/EmotionRecoveryChart.tsx] 일일 리포트 '감정 회복' (디자인 시트 감정 완화 그래프 27~29번, 밝은 화면용)
 * - 위: 결론 한 문장 (도달 · 가까워짐 = 초록 / 멀어짐 · 그대로 = 회청색, 빨간 계열은 쓰지 않음) + 거리 변화 한 줄
 * - 가운데: 0~100 세로 눈금(0 · 40 · 60 · 100만), 40~60 회복 구간 띠, 대화 시작(빈 점) → 대화 끝(채운 점) 직선
 *   점 위에 '감정 이름 값' (예: 불안 80 → 슬픔 52)
 * - 아래: 회복 구간까지 거리 '대화 전 → 대화 후'
 * - 가로는 화면 너비에 맞춰 늘고 줄어듦 (viewBox, 실시간 반응형)
 * - 값 계산은 features/report/emotionRecovery
 */
import type { ConversationDetails } from '../reportDay'
import { emotionPoint, recoveryDistance, RECOVERY_MAX, RECOVERY_MIN } from '../emotionRecovery'
import { EMOTION_BY_ID } from '../reportEmotions'
import styles from './DailyReportPanel.module.css'

const W = 320
const H = 200
const LEFT = 44 // 세로 눈금 글자 자리
const BOTTOM = 176 // 0 의 높이
const X_START = 76
const X_END = 290
const y = (level: number) => BOTTOM - level * 1.6 // 100 → 16, 0 → 176

/** 숫자 뒤 조사 '이/가' (끝자리 읽는 소리 기준: 2 이 · 4 사 · 5 오 · 9 구 → '가', 나머지 → '이') */
const particle = (n: number) => ([2, 4, 5, 9].includes(n % 10) ? '가' : '이')

export default function EmotionRecoveryChart({ conversation }: { conversation: ConversationDetails }) {
  const start = emotionPoint(conversation, 'start')
  const end = emotionPoint(conversation, 'end')
  if (!start || !end) return <p className={styles.none}>감정 회복 기록이 없어요.</p>

  const before = recoveryDistance(start.level)
  const after = recoveryDistance(end.level)
  const good = after === 0 || after < before
  const stayed = before === 0 && after === 0 // 대화 시작부터 끝까지 회복 구간 안
  const message = stayed ? '감정 회복 구간 안에서 대화를 마쳤어요.'
    : after === 0 ? '감정 회복 구간에 도달했어요.'
    : after < before ? '감정 회복 구간에 가까워졌어요.'
      : after > before ? '감정 회복 구간에서 조금 멀어졌어요.'
        : '감정 회복 구간과의 거리가 그대로예요.'
  const tone = good ? styles.toneGood : styles.toneNeutral
  const name = (p: typeof start) => (p.emotion ? EMOTION_BY_ID[p.emotion].label : '감정')
  const startY = y(start.level)
  const endY = y(end.level)
  const inBand = end.level >= RECOVERY_MIN && end.level <= RECOVERY_MAX

  return (
    <div className={styles.recovery}>
      <p className={`${styles.recoveryMessage} ${tone}`}>{message}</p>
      <p className={styles.recoverySub}>
        {stayed ? '대화하는 동안 회복 구간을 벗어나지 않았어요.' : `회복 구간까지의 거리가 ${before}에서 ${after}${particle(after)} 되었어요.`}
      </p>
      <svg
        className={styles.recoveryChart}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`대화 시작 ${name(start)} ${start.level}, 대화 끝 ${name(end)} ${end.level}. 감정 회복 구간은 ${RECOVERY_MIN}에서 ${RECOVERY_MAX}이에요.`}
      >
        <rect x={LEFT} y={y(RECOVERY_MAX)} width={W - LEFT} height={y(RECOVERY_MIN) - y(RECOVERY_MAX)} className={styles.recoveryBand} />
        <text x={LEFT + 8} y={y(RECOVERY_MAX) + 20} className={styles.recoveryBandLabel}>회복 구간</text>
        <line x1={LEFT} y1={BOTTOM} x2={W} y2={BOTTOM} className={styles.recoveryAxis} />
        {[100, RECOVERY_MAX, RECOVERY_MIN, 0].map((tick) => (
          <text key={tick} x={LEFT - 10} y={y(tick) + 4} textAnchor="end" className={styles.recoveryTick}>{tick}</text>
        ))}
        <line x1={X_START} y1={startY} x2={X_END} y2={endY} className={styles.recoveryLine} />
        <circle cx={X_START} cy={startY} r="6" className={styles.recoveryStart} />
        <circle cx={X_END} cy={endY} r="7" className={`${styles.recoveryEnd} ${tone}`} />
        <text x={X_START} y={startY - 14} textAnchor="middle" className={styles.recoveryValue}>{name(start)} {start.level}</text>
        <text x={X_END} y={endY - (inBand ? 20 : 14)} textAnchor="middle" className={`${styles.recoveryValue} ${styles.recoveryValueEnd} ${tone}`}>{name(end)} {end.level}</text>
        <text x={X_START} y={H - 4} textAnchor="middle" className={styles.recoveryCaption}>대화 시작</text>
        <text x={X_END} y={H - 4} textAnchor="middle" className={styles.recoveryCaption}>대화 끝</text>
      </svg>
      <div className={styles.recoveryDistance}>
        <span>회복 구간까지 거리</span>
        <span className={styles.recoveryDistanceValues}>
          대화 전 <b>{before}</b>
          <span aria-hidden="true" className={styles.recoveryArrow}>→</span>
          대화 후 <b className={tone}>{after}</b>
        </span>
      </div>
    </div>
  )
}
