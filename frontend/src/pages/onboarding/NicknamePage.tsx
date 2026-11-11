/**
 * [pages/onboarding] 4. 설문 3/4 – 닉네임 설정 화면
 * - 디자인 시트 "app 3-1 · 설문 – 닉네임 설정" 기준
 * - 2~10자, 한글/영문/숫자만 허용. 조건에 맞으면 테두리와 안내 문구 색이 바뀜
 * - 추천 이름 칩을 누르면 바로 입력됨
 * - '다음' → 사용법
 */
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PrimaryButton from '../../components/common/PrimaryButton'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import { ROUTES } from '../../constants/routes'
import SurveyHeader from '../../features/onboarding/components/SurveyHeader'
import styles from './Onboarding.module.css'

const SUGGESTIONS = ['포근한밤', '새벽별', '꿀잠러']
const MAX = 10

function validate(nick: string) {
  const n = Array.from(nick).length
  if (n === 0) return { ok: false, hint: '한글, 영문, 숫자만 쓸 수 있어요.', tone: 'normal' as const }
  if (n < 2) return { ok: false, hint: '2자 이상 입력해 주세요.', tone: 'error' as const }
  if (!/^[가-힣A-Za-z0-9]+$/.test(nick)) return { ok: false, hint: '띄어쓰기와 특수문자는 쓸 수 없어요.', tone: 'error' as const }
  return { ok: true, hint: '멋진 이름이에요!', tone: 'ok' as const }
}

export default function NicknamePage() {
  const navigate = useNavigate()
  const [nick, setNick] = useState('몽글이')
  const { ok, hint, tone } = validate(nick)
  const bamtori = BAMTORI_BY_ID.dan // TODO: 설문 1단계에서 고른 밤토리 (store)

  return (
    <main className={`screen ${styles.page}`}>
      <SurveyHeader
        step={3}
        title={'온밤에서 불릴\n닉네임을 정해주세요'}
        desc={'밤토리가 이 이름으로 불러드려요.\n마이페이지에서 언제든 바꿀 수 있어요.'}
      />

      <div className={styles.field}>
        <label htmlFor="nickname" className={styles.fieldLabel}>
          닉네임
        </label>
        <div className={styles.inputWrap}>
          <input
            id="nickname"
            type="text"
            maxLength={MAX}
            value={nick}
            placeholder="2~10자로 입력해 주세요"
            className={`${styles.input} ${ok ? styles.inputValid : ''}`}
            onChange={(e) => setNick(e.target.value.slice(0, MAX))}
          />
          <span className={styles.counter}>
            {Array.from(nick).length}/{MAX}
          </span>
        </div>
        <span className={`${styles.hint} ${tone === 'ok' ? styles.hintOk : tone === 'error' ? styles.hintError : ''}`}>
          {hint}
        </span>
      </div>

      <div className={styles.suggest}>
        <span>이런 이름은 어때요?</span>
        <div className={styles.chips}>
          {SUGGESTIONS.map((s) => (
            <button key={s} type="button" className={styles.chip} onClick={() => setNick(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.greet}>
        <img src={bamtori.image} alt="" />
        <div className={styles.bubble}>{ok ? `${nick}님, 반가워요! 오늘 밤도 함께할게요.` : '어떻게 불러드리면 좋을까요?'}</div>
      </div>

      <PrimaryButton className={styles.bottom} disabled={!ok} onClick={() => navigate(ROUTES.GUIDE)}>
        다음
      </PrimaryButton>
    </main>
  )
}
