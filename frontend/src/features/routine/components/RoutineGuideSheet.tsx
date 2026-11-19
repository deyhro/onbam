/**
 * [features/routine/components/RoutineGuideSheet.tsx] 루틴 안내 팝업
 * - 루틴 카드의 정보 버튼을 누르면 아래에서 올라오는 팝업
 * - 토리(취침: 달밤토리 / 기상: 깐밤토리)가 말풍선으로 방법을 설명해 줌 (constants/routines 의 guide)
 */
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

function vocativeSuffix(last: string) {
  return (last.charCodeAt(0) - '가'.charCodeAt(0)) % 28 === 0 ? '야' : '아'
}

function informalName(nickname: string | null) {
  const name = nickname?.trim().replace(/님+$/, '').trim() ?? ''
  if (!/^[가-힣]+$/.test(name)) return name
  const base = name === DEFAULT_NICKNAME ? name.slice(0, -1) : name
  const last = base.slice(-1)
  if (base.length > 2 && last === vocativeSuffix(base.slice(-2, -1))) return base
  return base + vocativeSuffix(last)
}

export default function RoutineGuideSheet({ kind, routine, nickname, onClose }: Props) {
  const tori = ROUTINE_TORI[kind]
  const isCustom = !RECOMMENDED_ROUTINES[kind].some(item => item.id === routine.id)
  const name = informalName(nickname)
  const greeting = name ? `${name}, ` : ''
  const guide = isCustom ? greeting + CUSTOM_GUIDE[kind] : routine.guide

  return (
    <BottomSheet label={`${routine.label} 안내`} onClose={onClose} className={`${styles.sheet} ${styles[kind]}`}>
      <div className={styles.guide}>
        <h2 className={styles.guideTitle}>{routine.label}</h2>

        <div className={styles.talk}>
          <img src={tori.image} alt={tori.name} className={styles.talkTori} />
          <div className={styles.bubble}>
            <p className={styles.bubbleText}>{guide}</p>
          </div>
        </div>

        <div className={styles.guideActions}>
          <button type="button" className={styles.submit} onClick={onClose}>
            {isCustom ? '알겠어' : '알겠어요'}
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
