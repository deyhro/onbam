/**
 * [components/common/MorningSky.tsx] 점수에 따라 해가 떠오르는 아침 하늘 배경
 * - 메인 홈·수면 만족도에서 기상 시간 ~ 취침 3시간 전에 사용 (그 밖의 시간은 밤하늘 StarSky)
 * - score: 0~100. 점수가 높을수록 해가 높이 뜨고 하늘이 맑고 밝아짐 (색은 constants/morningSky)
 * - 빛 입자: 점수만큼 작은 빛 알갱이가 천천히 떠오르며 반짝임 (밤하늘 '점수만큼 별'과 짝)
 *   떴다 사라지는 주기 6~12초 = 밤하늘 별 반짝임 주기와 같음
 * - intro: true 면 열릴 때 해가 아래에서 제자리로 1.8초 동안 떠오르고, 흐린 새벽빛이 걷힘
 *   (메인 홈에서 사용. 점수 숫자가 0부터 올라가는 건 HomePage 가 맞춰서 처리)
 * - 움직임 줄이기 설정이면 해 떠오르기·빛 입자 움직임 없음
 * - 하늘 색은 화면에 꽉 차게 늘리고, 해 · 빛 번짐은 따로 그려서 가로 · 세로 비율을 지킴 (화면이 길어도 해가 둥근 원)
 * - 부모 요소가 position: relative 여야 함 (.screen 클래스가 이미 relative)
 */
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react'
import { MORNING_MOTES_PER_POINT, MORNING_SKY_KEYS, type MorningSkyKey } from '../../constants/morningSky'
import styles from './MorningSky.module.css'

const WIDTH = 360
const HEIGHT = 650
const STOPS = [0, 0.25, 0.5, 0.75, 1]
const MAX_MOTES = Math.round(100 * MORNING_MOTES_PER_POINT)

function hexToRgb(hex: string) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
}

function mixColor(a: string, b: string, t: number) {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  return '#' + ca.map((v, i) => Math.round(v + (cb[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** 점수 사이 값은 가까운 두 단계의 색·해 위치를 섞음 */
function skyAt(score: number): MorningSkyKey {
  const s = Math.min(100, Math.max(0, score))
  const keys = MORNING_SKY_KEYS
  const i = Math.max(1, keys.findIndex((k) => k.score >= s))
  const a = keys[i - 1]
  const b = keys[i]
  const t = (s - a.score) / (b.score - a.score)
  return {
    score: s,
    sky: a.sky.map((c, j) => mixColor(c, b.sky[j], t)) as MorningSkyKey['sky'],
    sunY: mix(a.sunY, b.sunY, t),
    sunR: mix(a.sunR, b.sunR, t),
    glowR: mix(a.glowR, b.glowR, t),
    glowIn: mixColor(a.glowIn, b.glowIn, t),
    glowOut: mixColor(a.glowOut, b.glowOut, t),
    glowOpacity: mix(a.glowOpacity, b.glowOpacity, t),
  }
}

/** 항상 같은 결과를 내는 간단한 난수 (다시 그려도 빛 입자 위치가 그대로) */
function seeded(seed: number) {
  let t = seed
  return () => {
    t = (t * 16807) % 2147483647
    return t / 2147483647
  }
}

const MOTES = (() => {
  const rand = seeded(11)
  return Array.from({ length: MAX_MOTES }, () => ({
    size: 3 + rand() * 4,
    x: rand() * 350,
    y: 120 + rand() * 470,
    opacity: 0.55 + rand() * 0.45,
    dur: 6 + rand() * 6,
    delay: -rand() * 12,
  }))
})()

type Props = {
  score: number
  intro?: boolean
  className?: string
}

export default function MorningSky({ score, intro = false, className = '' }: Props) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  // 해를 그리는 칸의 높이 (가로 360 기준). 화면 크기가 바뀌면(회전 · 키보드 · 창 크기) 바로 다시 계산
  const [sunHeight, setSunHeight] = useState(HEIGHT)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const { width, height } = el.getBoundingClientRect()
      if (width > 0 && height > 0) setSunHeight(Math.round((WIDTH * height) / width))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  const p = skyAt(score)
  const cx = WIDTH / 2
  const cy = sunHeight * p.sunY // 해 높이: 화면 높이 대비 비율 (예전과 같은 자리)
  const motes = Math.round(Math.min(100, Math.max(0, score)) * MORNING_MOTES_PER_POINT)

  return (
    <div ref={ref} className={`${styles.sky} ${className}`} aria-hidden="true">
      <svg className={styles.svg} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={`${id}k`} x1="0" y1="0" x2="0" y2="1">
            {p.sky.map((c, i) => (
              <stop key={i} offset={STOPS[i]} stopColor={c} />
            ))}
          </linearGradient>
          <radialGradient id={`${id}g`} cx={cx} cy={cy} r={p.glowR} gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={p.glowIn} stopOpacity={p.glowOpacity} />
            <stop offset="0.22" stopColor={p.glowOut} stopOpacity={p.glowOpacity * 0.5} />
            <stop offset="0.6" stopColor={p.glowOut} stopOpacity={p.glowOpacity * 0.12} />
            <stop offset="1" stopColor={p.glowOut} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}d`}>
            <stop offset="0" stopColor={p.glowIn} />
            <stop offset="0.7" stopColor={p.glowIn} />
            <stop offset="1" stopColor={p.glowOut} />
          </radialGradient>
          <filter id={`${id}b`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <rect width={WIDTH} height={HEIGHT} fill={`url(#${id}k)`} />
      </svg>

      {/* 해 · 빛 번짐: 하늘과 따로 그림. 가로 360 기준으로 가로 · 세로를 같은 비율로 늘려서 화면이 길어져도 둥근 원 그대로
          (viewBox 높이를 화면 비율에 맞춰 실시간으로 바꿈 → 해 높이는 예전처럼 화면 높이의 sunY 비율) */}
      <svg className={styles.svg} viewBox={`0 0 ${WIDTH} ${sunHeight}`}>
        <g className={intro ? styles.glowIntro : ''}>
          <g className={intro ? styles.sunIntro : ''} style={{ '--rise': `${sunHeight * 0.45}px` } as CSSProperties}>
            <circle cx={cx} cy={cy} r={p.glowR} fill={`url(#${id}g)`} />
            <circle cx={cx} cy={cy} r={p.sunR} fill={`url(#${id}d)`} filter={`url(#${id}b)`} opacity={0.75 + score / 400} />
          </g>
        </g>
      </svg>

      {intro && <div className={styles.dawnVeil} />}

      {MOTES.slice(0, motes).map((m, i) => (
        <span
          key={i}
          className={styles.mote}
          style={
            {
              width: m.size,
              height: m.size,
              left: m.x,
              top: m.y,
              '--o': m.opacity,
              '--dur': `${m.dur}s`,
              '--delay': `${m.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
