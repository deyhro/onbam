/**
 * [features/routine/components/AddRoutineSheet.tsx] 루틴 직접 추가 팝업 (디자인 시트 v3 · 루틴 직접 추가)
 * - 고르기 화면의 '+ 직접 추가'를 누르면 아래에서 올라오는 팝업
 * - 한 줄: [이모지 칸] + [루틴 이름]. 둘 다 상자 없이 아래 선
 *   · 이모지 칸을 누르면 휴대폰 키보드가 열림 → 안드로이드 기본 이모지 키보드에서 하나 고르면 들어감
 *     (이모지 하나만 남기고 글자는 받지 않음). 비워 두면 목록에서도 빈칸
 * - '추가하기' → 고르기 목록 맨 위에 붙고 바로 선택된 채로 팝업이 닫힘 (이름이 없으면 흐리게 막힘)
 * - 색은 루틴 화면과 같게 (취침: 남색 시트 + 달빛 버튼 / 기상: 흰 시트 + 남색 버튼)
 */
import { useState, type FormEvent } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import { CUSTOM_ROUTINE_MAX, type RoutineKind } from '../../../constants/routines'
import styles from './RoutineBoard.module.css'

type Props = {
  kind: RoutineKind
  onAdd: (label: string, emoji: string) => void
  onClose: () => void
}

/** 입력한 글자 중 마지막 이모지 하나만 꺼냄 (이모지가 없으면 빈칸) */
function pickEmoji(text: string) {
  const parts = Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(text), (part) => part.segment)
  return parts.reverse().find((part) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(part)) ?? ''
}

export default function AddRoutineSheet({ kind, onAdd, onClose }: Props) {
  const [text, setText] = useState('')
  const [emoji, setEmoji] = useState('')
  const placeholder = kind === 'bed' ? '따뜻한 차 한 잔 마시기' : '창가 화분에 물 주기'

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const label = text.trim().slice(0, CUSTOM_ROUTINE_MAX)
    if (!label) return
    onAdd(label, emoji)
  }

  return (
    <BottomSheet label="나만의 루틴 추가" title="나만의 루틴 추가" onClose={onClose} className={`${styles.sheet} ${styles[kind]}`}>
      <form className={styles.sheetBody} onSubmit={onSubmit}>
        <div className={styles.addLine}>
          {/* 이모지 칸: 비어 있으면 웃는 얼굴 표시, 넣으면 그 이모지 */}
          <label className={styles.emojiField}>
            {!emoji && (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M8.5 14.5c1.8 2 5.2 2 7 0" />
                <path d="M9 9.5h.01M15 9.5h.01" strokeWidth="2.4" />
              </svg>
            )}
            <input
              className={styles.emojiInput}
              value={emoji}
              aria-label="이모지 넣기 (휴대폰 이모지 키보드)"
              onChange={(e) => setEmoji(pickEmoji(e.target.value))}
            />
          </label>
          {/* 루틴 이름 + 글자 수 */}
          <label className={styles.nameField}>
            <span className="sr-only">루틴 이름</span>
            <input
              className={styles.nameInput}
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
        </div>

        {/* 주 버튼 하나: 이름을 쓰기 전에는 흐리게 막힘 */}
        <button type="submit" className={styles.primary} disabled={!text.trim()}>
          추가하기
        </button>
      </form>
    </BottomSheet>
  )
}
