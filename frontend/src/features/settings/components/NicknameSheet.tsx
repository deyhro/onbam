/**
 * [features/settings/components/NicknameSheet.tsx] 닉네임 변경 팝업 (디자인 시트 v3)
 * - 설정의 '닉네임'을 누르면 아래에서 올라옴
 * - 입력칸은 상자 없이 아래 선 하나 + 글자 수. 조건에 안 맞을 때만 빨간 안내 한 줄
 *   (규칙은 설문 닉네임 화면과 같음: features/onboarding/nickname.ts)
 * - 주 버튼 '저장' 하나. 닫기는 오른쪽 위 X (또는 뒤 배경 · 손잡이 끌어내리기)
 */
import { useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import { NICKNAME_MAX, validateNickname } from '../../onboarding/nickname'
import styles from './SettingsSheets.module.css'

type Props = {
  value: string
  onSave: (nickname: string) => void
  onClose: () => void
}

export default function NicknameSheet({ value, onSave, onClose }: Props) {
  const [nick, setNick] = useState(value)
  const { ok, hint, tone } = validateNickname(nick)

  return (
    <BottomSheet label="닉네임 변경" title="닉네임 변경" onClose={onClose}>
      <div className={styles.sheetBody}>
        <p className={styles.desc}>밤토리가 어떤 이름으로 불러주면 좋을까요?</p>
        <label className={styles.nameField}>
          <input
            type="text"
            maxLength={NICKNAME_MAX}
            value={nick}
            aria-label="닉네임"
            placeholder="2~10자로 입력해 주세요."
            onChange={(e) => setNick(e.target.value.slice(0, NICKNAME_MAX))}
          />
          <span className={styles.counter}>
            {Array.from(nick).length}/{NICKNAME_MAX}
          </span>
        </label>
        {tone === 'error' && <p className={styles.hintError} role="alert">{hint}</p>}
        <PrimaryButton disabled={!ok} onClick={() => onSave(nick)}>
          저장
        </PrimaryButton>
      </div>
    </BottomSheet>
  )
}
