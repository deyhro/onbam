/**
 * [features/routine/components/RoutineGuideSheet.tsx] 루틴 안내 팝업
 * - 루틴 목록에서 루틴을 누르면 아래에서 올라오는 팝업
 * - 토리(취침: 달밤토리 / 기상: 깐밤토리)가 말풍선으로 방법을 설명해 줌 (constants/routines 의 guide)
 * - '완료' 버튼이나 팝업 닫기(뒤 배경·끌어내리기·뒤로가기) 모두 그 루틴을 완료 → onClose()
 */
import BottomSheet from '../../../components/common/BottomSheet'
import { CUSTOM_GUIDE, ROUTINE_TORI, type Routine, type RoutineKind } from '../../../constants/routines'
import styles from './RoutineBoard.module.css'

type Props = {
  kind: RoutineKind
  routine: Routine
  onClose: () => void
}

export default function RoutineGuideSheet({ kind, routine, onClose }: Props) {
  const tori = ROUTINE_TORI[kind]
  const guide = routine.guide ?? CUSTOM_GUIDE[kind]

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
            완료
          </button>
        </div>
      </div>
    </BottomSheet>
  )
}
