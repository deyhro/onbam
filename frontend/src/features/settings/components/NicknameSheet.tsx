/**
 * [features/settings/components/NicknameSheet.tsx] 닉네임 변경 팝업
 * - 설정의 '닉네임'을 누르면 아래에서 올라옴
 * - 규칙은 설문 닉네임 화면과 같음 (features/onboarding/nickname.ts)
 * - 저장하면 onSave(새 닉네임). 뒤 배경·터치 바 끌어내리기·'취소' → 닫힘
 */
import { useState } from 'react'
import BottomSheet from '../../../components/common/BottomSheet'
import PrimaryButton from '../../../components/common/PrimaryButton'
import sheet from '../../../components/common/SheetForm.module.css'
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
    <BottomSheet label="닉네임 변경" onClose={onClose}>
      <div className={sheet.body}>
        <h2 className={sheet.title}>닉네임 변경</h2>
        <p className={sheet.desc}>밤토리가 어떤 이름으로 불러주면 좋을까요?</p>
        <div className={styles.inputWrap}>
          <label htmlFor="settingsNickname" className="sr-only">
            닉네임
          </label>
          <input
            id="settingsNickname"
            type="text"
            maxLength={NICKNAME_MAX}
            value={nick}
            placeholder="2~10자로 입력해 주세요"
            className={`${styles.input} ${ok ? styles.inputValid : ''}`}
            onChange={(e) => setNick(e.target.value.slice(0, NICKNAME_MAX))}
          />
          <span className={styles.counter}>
            {Array.from(nick).length}/{NICKNAME_MAX}
          </span>
          <span className={`${styles.hint} ${tone === 'ok' ? styles.hintOk : tone === 'error' ? styles.hintError : ''}`}>
            {hint}
          </span>
        </div>
        <div className={sheet.actions}>
          <button type="button" className={sheet.cancel} onClick={onClose}>
            취소
          </button>
          <PrimaryButton disabled={!ok} onClick={() => onSave(nick)}>
            저장
          </PrimaryButton>
        </div>
      </div>
    </BottomSheet>
  )
}
