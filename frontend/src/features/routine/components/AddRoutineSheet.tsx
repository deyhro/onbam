/**
 * [features/routine/components/AddRoutineSheet.tsx] 루틴 직접 추가 팝업
 * - 루틴 화면의 '+ 직접 추가'를 누르면 아래에서 올라오는 팝업
 * - 문구를 적고 '추가하기' → 오늘의 루틴 목록 맨 위에 붙음 (팝업은 열린 채로 계속 추가 가능)
 * - 아래에 내가 추가한 루틴 목록 → '삭제'로 지울 수 있음 (루틴 목록의 × 버튼과 같은 동작)
 * - 색은 루틴 화면과 같게 (취침: 어두움 / 기상: 밝음)
 */
import { useState, type FormEvent } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import sheet from '../../../components/common/SheetForm.module.css'
import { CUSTOM_ROUTINE_MAX, type Routine, type RoutineKind } from '../../../constants/routines'
import styles from './RoutineBoard.module.css'

type Props = {
  kind: RoutineKind
  custom: Routine[]
  onAdd: (text: string) => void
  onRemove: (routine: Routine) => void // 삭제 (되돌리기 안내는 루틴 화면이 띄움)
  onClose: () => void
}

export default function AddRoutineSheet({ kind, custom, onAdd, onRemove, onClose }: Props) {
  const [text, setText] = useState('')
  const placeholder = kind === 'bed' ? '예) 따뜻한 차 한 잔 마시기' : '예) 창가 화분에 물 주기'

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const label = text.trim().slice(0, CUSTOM_ROUTINE_MAX)
    if (!label) return
    onAdd(label)
    setText('')
  }

  return (
    <BottomSheet label="루틴 직접 추가" onClose={onClose} className={`${styles.sheet} ${styles[kind]}`}>
      <form className={sheet.body} onSubmit={onSubmit}>
        <h2 className={sheet.title}>나만의 루틴 추가</h2>
        <label className={styles.field}>
          <span className="sr-only">루틴 이름</span>
          <input
            className={styles.input}
            value={text}
            maxLength={CUSTOM_ROUTINE_MAX}
            placeholder={placeholder}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          <span className={styles.counter} aria-hidden="true">
            {text.length}/{CUSTOM_ROUTINE_MAX}
          </span>
        </label>

        {custom.length > 0 && (
          <div className={styles.customBox}>
            <span className={styles.customHead}>내가 추가한 루틴</span>
            <ul className={styles.customList}>
              {custom.map((r) => (
                <li key={r.id} className={styles.customRow}>
                  <span>{r.label}</span>
                  <button type="button" className={styles.sheetRemove} aria-label={`${r.label} 삭제`} onClick={() => onRemove(r)}>
                    삭제
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className={sheet.actions}>
          <button type="button" className={`${sheet.cancel} ${styles.sheetCancel}`} onClick={onClose}>
            닫기
          </button>
          <button type="submit" className={styles.submit} disabled={!text.trim()}>
            추가하기
          </button>
        </div>
      </form>
    </BottomSheet>
  )
}
