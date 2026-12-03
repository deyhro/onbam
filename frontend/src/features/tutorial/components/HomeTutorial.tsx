/**
 * [features/tutorial/components/HomeTutorial.tsx] 홈 튜토리얼 (튜토리얼 시안 v6)
 * - 온보딩을 마치고 홈에 처음 들어왔을 때 한 번 뜸 (봤는지는 store/tutorial, 이 기기에 기억)
 * - 화면 전체를 어두운 막으로 덮고, 설명하는 버튼 자리만 뚫어서 한 단계씩 보여 줌
 *   0. 시작 인사 (ONBAM 워드마크) → 1. 채팅 → 2. 리포트 보기 → 3. 취침·기상 구역 → 4. 설정
 * - 화면 아무 곳이나 누르면 다음 단계. 튜토리얼 중에는 홈의 버튼이 눌리지 않음 (막이 위를 덮음)
 * - '건너뛰기' 또는 마지막 '시작하기' → onDone (HomePage 가 봤음으로 저장)
 * - 폰의 뒤로가기 버튼 → 앱이 꺼지지 않고 튜토리얼만 닫힘 ('건너뛰기'와 같음, native/backButton)
 * - 뚫는 자리: 고정 숫자가 아니라 실제 버튼의 위치 · 크기를 재서 뚫음
 *   → 화면 크기 · 키보드 · 글자 크기가 바뀌거나 채팅 버튼을 옮겨 둬도 그 자리를 따라감
 * - 설명 글: 뚫린 자리 바로 위나 아래에 붙음 (채팅은 위, 설정은 아래, 나머지는 빈 공간이 넓은 쪽)
 * - 밤 · 아침: 막 색과 취침 · 기상 순서만 다름 (아침은 기상이 먼저)
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { pushBackHandler } from '../../../native/backButton'
import styles from './HomeTutorial.module.css'

/** 튜토리얼이 뚫을 홈 화면의 요소들 (HomePage 가 넘겨줌. 아직 없으면 null) */
export type TutorialTargets = {
  chat: () => HTMLElement | null // 채팅 버튼
  report: () => HTMLElement | null // '리포트 보기'
  plan: () => HTMLElement | null // 수면 계획 띠 (시간 변경 + 루틴 두 줄)
  settings: () => HTMLElement | null // 설정 톱니바퀴 버튼
}

type Props = {
  morning: boolean
  targets: TutorialTargets
  onDone: () => void
}

/** 뚫린 자리 (튜토리얼 막 기준 px) */
type Hole = { x: number; y: number; w: number; h: number; r: number }

const PAD = 2 // 버튼 크기보다 사방으로 더 뚫는 여유
const GAP = 12 // 뚫린 자리와 설명 글 사이 간격
const LAST = 4 // 마지막 단계 번호

/** 요소 → 막 기준 위치 · 크기 */
function measure(el: Element, base: DOMRect) {
  const r = el.getBoundingClientRect()
  return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height }
}

/** 동그랗게 뚫기: center 요소(아이콘)의 정중앙에, size 요소(버튼) 크기 + 여유 만큼 */
function circleHole(center: Element, size: Element, base: DOMRect): Hole {
  const c = measure(center, base)
  const s = measure(size, base)
  const d = Math.max(s.w, s.h) + PAD * 2
  return { x: c.x + c.w / 2 - d / 2, y: c.y + c.h / 2 - d / 2, w: d, h: d, r: d / 2 }
}

/** 각지게 뚫기: 요소 크기 + pad 여유 */
function rectHole(el: Element, base: DOMRect, pad: number): Hole {
  const m = measure(el, base)
  return { x: m.x - pad, y: m.y - pad, w: m.w + pad * 2, h: m.h + pad * 2, r: 0 }
}

export default function HomeTutorial({ morning, targets, onDone }: Props) {
  const overlayRef = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  const [hole, setHole] = useState<Hole | null>(null) // null = 아직 재기 전 (0단계는 화면 가운데 점)
  const [height, setHeight] = useState(0) // 막 높이 (설명을 위에 붙일 때 bottom 계산용)

  // 지금 단계의 뚫을 자리를 잼
  const update = useCallback(() => {
    const overlay = overlayRef.current
    if (!overlay) return
    const base = overlay.getBoundingClientRect()
    setHeight(base.height)
    // 0단계 · 요소를 못 찾았을 때: 화면 가운데 크기 0 → 화면 전체가 막
    const none: Hole = { x: base.width / 2, y: base.height / 2, w: 0, h: 0, r: 0 }
    if (step === 1) {
      const chat = targets.chat()
      setHole(chat ? circleHole(chat.querySelector('svg') ?? chat, chat, base) : none)
    } else if (step === 2) {
      const report = targets.report()
      setHole(report ? rectHole(report, base, PAD) : none) // 모서리 둥글리지 않음
    } else if (step === 3) {
      const plan = targets.plan()
      setHole(plan ? rectHole(plan, base, 0) : none) // 띠 전체, 여유 없음
    } else if (step === 4) {
      const settings = targets.settings()
      const icon = settings?.querySelector('svg') ?? settings
      setHole(icon ? circleHole(icon, icon, base) : none) // 톱니바퀴 아이콘 크기
    } else {
      setHole(none)
    }
  }, [step, targets])

  // 단계가 바뀌면: 그 요소가 화면 밖(스크롤 아래)에 있으면 보이게 옮긴 뒤 잼
  useLayoutEffect(() => {
    const el = [null, targets.chat, targets.report, targets.plan, targets.settings][step]?.()
    el?.scrollIntoView({ block: 'nearest' })
    update()
  }, [step, targets, update])

  // 화면 크기 · 키보드 · 글자 크기 · 스크롤이 바뀌면 바로 다시 잼 (실시간 반응형)
  useLayoutEffect(() => {
    const overlay = overlayRef.current
    if (!overlay) return
    const observer = new ResizeObserver(update)
    observer.observe(overlay)
    window.addEventListener('resize', update)
    window.visualViewport?.addEventListener('resize', update)
    document.addEventListener('scroll', update, true) // true: 홈 안쪽 스크롤 영역의 스크롤도 받음
    void document.fonts?.ready.then(update) // 글꼴을 다 불러오면 글자 크기가 바뀌므로 한 번 더
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
      window.visualViewport?.removeEventListener('resize', update)
      document.removeEventListener('scroll', update, true)
    }
  }, [update])

  // 폰 뒤로가기: 튜토리얼이 떠 있는 동안 등록 → 누르면 튜토리얼만 닫힘 (바텀시트와 같은 방식)
  // onDoneRef: 화면이 다시 그려져도 등록은 한 번만 하고, 누를 때는 가장 최신 onDone 을 부르기 위해
  const onDoneRef = useRef(onDone)
  useEffect(() => {
    onDoneRef.current = onDone
  }, [onDone])
  useEffect(() => pushBackHandler(() => onDoneRef.current()), []) // 돌려받은 함수 = 튜토리얼이 사라질 때 등록 해제

  const next = () => (step < LAST ? setStep(step + 1) : onDone())

  // 아래 버튼을 눌렀을 때 막의 '다음 단계'가 한 번 더 실행되지 않게
  const onSkip = (e: MouseEvent) => {
    e.stopPropagation()
    onDone()
  }
  const onNext = (e: MouseEvent) => {
    e.stopPropagation()
    next()
  }

  // 단계별 설명 (3단계는 밤 · 아침에 따라 취침 · 기상 순서가 바뀜)
  const zone = morning ? '기상 · 취침' : '취침 · 기상'
  const tips = [
    null,
    { title: '밤토리와 대화', text: '음성이나 글로 오늘 하루를 이야기할 수 있어요.' },
    { title: '리포트 보기', text: '감정 회복 리포트를 볼 수 있어요. 보는 법은 리포트 화면의 물음표에 있어요.' },
    {
      title: `${zone} 루틴`,
      text: `시간 변경으로 ${morning ? '기상·취침' : '취침·기상'} 시간을 바꿀 수 있어요. ${
        morning ? '기상 루틴이나 취침 루틴' : '취침 루틴이나 기상 루틴'
      }을 누르면 오늘 할 루틴을 고르고 체크할 수 있어요.`,
    },
    { title: '설정', text: '수면 시간, 알림 같은 앱 설정을 바꿀 수 있어요.' },
  ]
  const tip = tips[step]

  // 설명 위치: 채팅은 위, 설정은 아래, 나머지는 뚫린 자리 위아래 중 빈 공간이 넓은 쪽
  let tipStyle: { top?: number; bottom?: number } = {}
  if (tip && hole) {
    const spaceAbove = hole.y
    const spaceBelow = height - (hole.y + hole.h)
    const above = step === 1 ? true : step === 4 ? false : spaceAbove > spaceBelow
    tipStyle = above ? { bottom: height - hole.y + GAP } : { top: hole.y + hole.h + GAP }
  }
  const align = step === 1 ? styles.alignCenter : step === 4 ? styles.alignRight : ''

  return (
    <div
      ref={overlayRef}
      className={`${styles.overlay} ${morning ? styles.morning : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="온밤 사용법"
      onClick={next}
    >
      {hole && (
        <div
          className={styles.hole}
          style={{ left: hole.x, top: hole.y, width: hole.w, height: hole.h, borderRadius: hole.r }}
          aria-hidden="true"
        />
      )}

      {step === 0 && (
        <div className={styles.intro}>
          <div className={styles.wordmark} lang="en">
            ONBAM
          </div>
          <p className={styles.introText}>온밤 사용법에 대해 알려드릴게요.</p>
        </div>
      )}

      {tip && hole && (
        // key: 단계가 바뀔 때마다 새로 그려서 나타나는 효과가 다시 실행되게
        <p key={step} className={`${styles.tip} ${align}`} style={tipStyle} aria-live="polite">
          <b>{tip.title}</b>
          <span>{tip.text}</span>
        </p>
      )}

      <div className={`${styles.controls} ${step === 0 ? styles.controlsStart : ''}`}>
        {step > 0 && (
          <button type="button" onClick={onSkip}>
            건너뛰기
          </button>
        )}
        <button type="button" onClick={onNext}>
          {step === 0 ? '화면을 누르면 시작해요.' : step === LAST ? '시작하기' : `${step} / ${LAST}  다음`}
        </button>
      </div>
    </div>
  )
}
