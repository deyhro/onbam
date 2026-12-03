/**
 * [features/routine/components/AddRoutineSheet.tsx] 루틴 직접 추가 팝업 (디자인 시트 v3 · 루틴 직접 추가)
 * - 고르기 화면의 '+ 직접 추가'를 누르면 아래에서 올라오는 팝업
 * - 한 줄: [이모지 칸] + [루틴 이름]. 둘 다 상자 없이 아래 선
 *   · 이모지 칸을 누르면 휴대폰 키보드가 열림 → 안드로이드 기본 이모지 키보드에서 하나 고르면 들어감
 *     (이모지 하나만 남기고 글자는 받지 않음). 비워 두면 목록에서도 빈칸
 * - '추가하기' → 고르기 목록 맨 위에 붙고 바로 선택된 채로 팝업이 닫힘 (이름이 없으면 흐리게 막힘)
 * - [12/3 추가] 목록에 이미 있는 이름(앞뒤 공백 제외, 추천 루틴 포함)이면 안내를 띄우고 추가를 막음
 *   (서버도 같은 이름이면 409 로 거부함 → 앱에서 먼저 막아야 폰과 서버 목록이 어긋나지 않음)
 * - 색은 루틴 화면과 같게 (취침: 남색 시트 + 달빛 버튼 / 기상: 흰 시트 + 남색 버튼)
 */
import { useState, type FormEvent } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import { CUSTOM_ROUTINE_MAX, type RoutineKind } from '../../../constants/routines'
import styles from './RoutineBoard.module.css'

type Props = {
  kind: RoutineKind
  existingLabels: string[] // [12/3 추가] 지금 고르기 목록에 있는 루틴 이름들 (추천 + 직접 추가)
  onAdd: (label: string, emoji: string) => void
  onClose: () => void
}

/** 입력한 글자 중 마지막 이모지 하나만 꺼냄 (이모지가 없으면 빈칸) */
function pickEmoji(text: string) {
  const parts = Array.from(new Intl.Segmenter('ko', { granularity: 'grapheme' }).segment(text), (part) => part.segment)
  return parts.reverse().find((part) => /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(part)) ?? ''
}

export default function AddRoutineSheet({ kind, existingLabels, onAdd, onClose }: Props) {
  const [text, setText] = useState('')
  const [emoji, setEmoji] = useState('')
  const placeholder = kind === 'bed' ? '따뜻한 차 한 잔 마시기' : '창가 화분에 물 주기'
  // [12/3 추가] 같은 이름이 이미 있는지 (앞뒤 공백을 빼고 글자가 완전히 같으면 같은 이름, 서버 검사와 같은 기준)
  const duplicate = text.trim() !== '' && existingLabels.some((label) => label.trim() === text.trim())

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    const label = text.trim().slice(0, CUSTOM_ROUTINE_MAX)
    if (!label || duplicate) return // 이름이 없거나 같은 이름이 있으면 추가하지 않음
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

        {/* [12/3 추가] 같은 이름 안내 (저장 실패 안내와 같은 글씨 모양) */}
        {duplicate && <p className={styles.note} role="alert">이미 있는 루틴이에요.</p>}

        {/* 주 버튼 하나: 이름을 쓰기 전이나 같은 이름이면 흐리게 막힘 */}
        <button type="submit" className={styles.primary} disabled={!text.trim() || duplicate}>
          추가하기
        </button>
      </form>
    </BottomSheet>
  )
}
