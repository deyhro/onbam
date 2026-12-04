/**
 * [features/routine/components/RoutineGuideSheet.tsx] 루틴 안내 팝업
 * - 루틴 카드의 정보 버튼을 누르면 아래에서 올라오는 팝업
 * - 토리(취침: 달밤토리 / 기상: 깐밤토리)가 말풍선으로 방법을 설명해 줌 (constants/routines 의 guide, 존댓말)
 * - 말풍선 글은 4줄을 넘지 않음 (12/3)
 *   · 기본 14px. 루틴 방법 중 하나라도 4줄을 넘으면 모두 들어갈 때까지 글자를 줄임
 *   · 줄인 크기는 모든 루틴 방법에 똑같이 씀 (어떤 루틴을 열어도 글자 크기가 같음)
 *   · 화면 폭이 바뀌면 다시 잼
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import { CUSTOM_GUIDE, RECOMMENDED_ROUTINES, ROUTINE_TORI, type Routine, type RoutineKind } from '../../../constants/routines'
import { DEFAULT_NICKNAME } from '../../../store/nickname'
import styles from './RoutineBoard.module.css'

type Props = {
  kind: RoutineKind
  routine: Routine
  nickname: string | null
  onClose: () => void
}

/** 말풍선 최대 줄 수 · 기본 글자 크기(CSS .bubbleText 와 같은 값) · 가장 작게 줄일 크기 */
const MAX_LINES = 4
const BASE_SIZE = 12
const MIN_SIZE = 12

/** 직접 추가 루틴 인사에 쓰는 이름: '몽글이' → '몽글님', '하늘' → '하늘님' */
function politeName(nickname: string | null) {
  const name = nickname?.trim().replace(/님+$/, '').trim() ?? ''
  if (!name) return ''
  const base = name === DEFAULT_NICKNAME ? name.slice(0, -1) : name
  return `${base}님`
}

/**
 * 모든 루틴 방법이 4줄 안에 들어가는 글자 크기를 찾음
 * - 말풍선과 같은 폭의 보이지 않는 글상자에 문구를 하나씩 넣어 줄 수를 셈
 * - ResizeObserver : 요소 크기가 바뀔 때마다 알려 주는 브라우저 기능
 */
function useGuideFontSize(ref: RefObject<HTMLParagraphElement | null>, texts: readonly string[]) {
  const [size, setSize] = useState(BASE_SIZE)

  useEffect(() => {
    const el = ref.current
    if (!el?.parentElement) return
    const parent = el.parentElement

    const measure = () => {
      const width = el.clientWidth
      if (!width) return
      // 재는 용도의 보이지 않는 글상자 (말풍선 글과 같은 스타일 · 같은 폭)
      const probe = document.createElement('p')
      probe.className = el.className
      probe.setAttribute('aria-hidden', 'true')
      Object.assign(probe.style, { position: 'absolute', left: '0', top: '0', width: `${width}px`, visibility: 'hidden' })
      parent.appendChild(probe)

      let next = MIN_SIZE
      for (let s = BASE_SIZE; s >= MIN_SIZE; s -= 0.5) {
        probe.style.fontSize = `${s}px`
        probe.textContent = '가'
        const oneLine = probe.offsetHeight // 한 줄 높이
        const fits = texts.every((text) => {
          probe.textContent = text
          return probe.offsetHeight <= oneLine * MAX_LINES + 1
        })
        if (fits) {
          next = s
          break
        }
      }
      probe.remove()
      setSize(next)
    }

    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect() // 팝업이 닫히면 감시 끝
  }, [ref, texts])

  return size
}

export default function RoutineGuideSheet({ kind, routine, nickname, onClose }: Props) {
  const tori = ROUTINE_TORI[kind]
  const isCustom = !RECOMMENDED_ROUTINES[kind].some(item => item.id === routine.id)
  const name = politeName(nickname)
  const greeting = name ? `${name}, ` : ''
  const guide = isCustom ? greeting + CUSTOM_GUIDE[kind] : routine.guide

  // 글자 크기를 맞출 때 비교하는 문구: 취침·기상 추천 루틴 방법 전부 + 직접 추가 루틴 인사말
  const allGuides = useMemo(
    () => [
      ...RECOMMENDED_ROUTINES.bed.map(item => item.guide ?? ''),
      ...RECOMMENDED_ROUTINES.wake.map(item => item.guide ?? ''),
      greeting + CUSTOM_GUIDE.bed,
      greeting + CUSTOM_GUIDE.wake,
    ],
    [greeting],
  )
  const textRef = useRef<HTMLParagraphElement>(null)
  const fontSize = useGuideFontSize(textRef, allGuides)

  return (
    <BottomSheet label={`${routine.label} 안내`} onClose={onClose} className={`${styles.sheet} ${styles[kind]}`}>
      <div className={styles.guide}>
        <h2 className={styles.guideTitle}>{routine.label}</h2>

        <div className={styles.talk}>
          <img src={tori.image} alt={tori.name} className={styles.talkTori} />
          <div className={styles.bubble}>
            <p ref={textRef} className={styles.bubbleText} style={{ fontSize }}>{guide}</p>
          </div>
        </div>

        <div className={styles.guideActions}>
          <button type="button" className={styles.submit} onClick={onClose}>
            알겠어요
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
