/**
 * [components/common/StarSky.tsx] 점수에 따라 별이 켜지는 밤하늘 배경
 * - 디자인 시트 "0-1 · 메인 홈 – 수면 만족도 · 밤하늘" 기준
 *   (아주 어두운 하늘 + 흐릿한 달빛색 네온 번짐 + 흰 별)
 * - score: 0~100. 0점은 별 없음, 100점은 별 MAX_STARS 개.
 *   점수가 높을수록 별 개수와 네온 번짐이 함께 커짐 (별은 모두 불투명도 100%)
 * - 별 위치는 항상 같은 순서로 만들어 두고 앞에서부터 점수만큼 보여줌
 *   → 슬라이더로 점수를 바꾸면 기존 별은 그대로, 새 별은 서서히 나타나고 빠지는 별도 서서히 사라짐 (0.8초)
 *   (별 220개를 항상 그려 두고 켜고 끄기만 함 → 사라질 때도 페이드가 됨)
 * - twinkle: true 면 일부 별이 서로 다른 때에 '깜빡' 밝아졌다 돌아옴 (별 모양 그대로, 주위 빛은 움직이지 않음)
 *   주기 6~12초 = 아침 하늘(MorningSky) 빛 입자가 떴다 사라지는 주기와 같음
 *   (메인 홈·수면 만족도에서 사용. 움직임 줄이기 설정이면 반짝임 없음)
 * - glow: 네온 번짐 정도. 'normal' 은 3군데(메인 홈), 'soft' 는 더 옅게 아래 2군데만(수면 만족도 시트)
 * - height: 하늘의 세로 길이 (가로 360 기준, 기본 650 = 화면 전체). 바텀시트처럼 낮은 곳은 그 높이를 넘기면
 *   별이 잘리지 않고 그 안에 모두 들어감 (100점이면 촘촘하게 가득)
 * - 부모 요소가 position: relative 여야 함 (.screen 클래스가 이미 relative)
 */
import { useId, type CSSProperties } from 'react'
import styles from './StarSky.module.css'

const MAX_STARS = 220
const WIDTH = 360
const SCREEN_HEIGHT = 650

type Star = {
  x: number
  y: number // 세로 위치 (0~1, 하늘 높이에 곱해서 사용)
  r: number
  big: boolean // 빛 번짐이 있는 큰 별
  twinkle: boolean
  dur: number // 반짝임 한 번 주기 (초)
  delay: number // 시작 시점을 별마다 다르게 (음수 = 이미 진행 중)
}

/** 항상 같은 결과를 내는 간단한 난수 (화면을 다시 그려도 별 위치가 그대로) */
function seeded(seed: number) {
  let t = seed
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let v = Math.imul(t ^ (t >>> 15), 1 | t)
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296
  }
}

const STARS: Star[] = (() => {
  const rand = seeded(20261112)
  return Array.from({ length: MAX_STARS }, (_, i) => {
    const big = i % 16 === 7 // 220개 중 14개
    return {
      x: rand() * WIDTH,
      y: rand(),
      r: big ? 1.8 + rand() * 0.5 : 0.6 + rand() * 0.9,
      big,
      twinkle: big || rand() < 0.4,
      dur: 6 + rand() * 6,
      delay: -rand() * 12,
    }
  })
})()

type Props = {
  score: number
  twinkle?: boolean
  animateBackground?: boolean
  height?: number
  glow?: 'normal' | 'soft'
  className?: string
}

export default function StarSky({
  score,
  twinkle = false,
  animateBackground = false,
  height = SCREEN_HEIGHT,
  glow = 'normal',
  className = '',
}: Props) {
  const gradientId = useId()
  const level = Math.min(100, Math.max(0, score)) / 100
  const count = Math.round(level * MAX_STARS)
  const neon = (0.1 + level * 0.3) * (glow === 'soft' ? 0.5 : 1) * (animateBackground ? 0.72 : 1)

  return (
    <div className={`${styles.sky} ${animateBackground ? styles.animatedSky : ''} ${className}`} aria-hidden="true">
      {animateBackground && (
        <>
          <div className={`${styles.flowingLight} ${styles.blueLight}`} />
          <div className={`${styles.flowingLight} ${styles.greenLight}`} />
          <div className={`${styles.flowingLight} ${styles.yellowLight}`} />
        </>
      )}
      <div className={`${styles.neon} ${styles.neonLeft}`} style={{ opacity: neon }} />
      <div className={`${styles.neon} ${styles.neonRight}`} style={{ opacity: neon * (animateBackground ? 0.77 : 0.85) }} />
      {glow === 'normal' && <div className={`${styles.neon} ${styles.neonTop}`} style={{ opacity: neon * 0.55 }} />}

      <svg className={styles.stars} viewBox={`0 0 ${WIDTH} ${height}`} preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id={gradientId}>
            <stop offset="0" stopColor="var(--sky-glow)" stopOpacity="0.9" />
            <stop offset="1" stopColor="var(--sky-glow)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {STARS.map((s, i) => {
          const moving = twinkle && s.twinkle
          const vars = {
            '--dur': `${s.dur}s`,
            '--delay': `${s.delay}s`,
          } as CSSProperties
          return (
            <g key={i} className={`${styles.star} ${i < count ? styles.on : ''} ${moving ? styles.twinkle : ''}`} style={vars}>
              {s.big && <circle className={styles.halo} cx={s.x} cy={s.y * height} r={s.r * (animateBackground ? 3.25 : 3)} fill={`url(#${gradientId})`} />}
              <circle className={styles.core} cx={s.x} cy={s.y * height} r={s.r} />
            </g>
          )
        })}
      </svg>
    </div>
  )
}
