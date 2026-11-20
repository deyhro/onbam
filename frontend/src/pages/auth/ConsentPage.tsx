import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeftIcon, MoonIcon } from '../../components/common/icons'
import PrimaryButton from '../../components/common/PrimaryButton'
import { ROUTES } from '../../constants/routes'
import { saveConsents } from '../../features/auth/api'
import styles from './ConsentPage.module.css'

// 화면 구성을 위한 안내 초안. 정식 약관과 동의 이력 저장은 인증 API 연동 시 연결합니다.
const agreements = [
  {
    id: 'terms', required: true, title: '서비스 이용약관 동의',
    description: '온밤의 서비스 이용에 관한 안내를 확인해 주세요.',
    detail: '온밤은 감정 기록, AI와의 대화, 취침 전 휴식 활동을 통해 하루를 돌아보는 서비스입니다. AI의 응답은 부정확할 수 있으며, 온밤은 의료 진단이나 치료를 제공하지 않습니다.',
  },
  {
    id: 'privacy', required: true, title: '개인정보 수집 및 이용 동의',
    description: '서비스 제공에 필요한 정보 이용 안내입니다.',
    detail: '계정 정보는 회원 식별에, 입력한 대화와 감정·수면 기록은 대화 및 개인 리포트 제공에 이용됩니다. 실제 수집 항목, 보유 기간, 처리 위탁 등 구체적인 내용은 정식 개인정보 안내에서 제공될 예정입니다.',
  },
  {
    id: 'news', required: false, title: '이벤트 및 혜택 안내 수신 동의',
    description: '온밤의 새로운 소식과 혜택을 받아볼 수 있어요.',
    detail: '새로운 서비스 소식과 이벤트·혜택 안내 수신에 대한 선택 동의입니다. 동의하지 않아도 온밤의 기본 서비스를 이용할 수 있습니다.',
  },
] as const

export default function ConsentPage() {
  const navigate = useNavigate()
  const [checked, setChecked] = useState<string[]>([])
  const allChecked = checked.length === agreements.length
  const canContinue = agreements.every((item) => !item.required || checked.includes(item.id))

  function toggle(id: string) {
    setChecked((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canContinue) return
    // 동의 내용 서버 저장 (POST /consents, 명세에만 있는 API → 서버에 없으면 넘어감). 기다리지 않고 바로 다음 화면
    void saveConsents({
      termsAgreed: checked.includes('terms'),
      privacyAgreed: checked.includes('privacy'),
      newsAgreed: checked.includes('news'),
    })
    navigate(ROUTES.BAMTORI_SELECT)
  }

  return (
    <main className={`screen ${styles.page}`}>
      <header className={styles.header}>
        <button type="button" className={styles.back} aria-label="로그인 화면으로 돌아가기" onClick={() => navigate(ROUTES.LOGIN)}>
          <ChevronLeftIcon />
        </button>
        <span lang="en" className={styles.brand}>ONBAM</span>
      </header>

      <div className={styles.intro}>
        <span className={styles.moon}><MoonIcon size={30} /></span>
        <p className={styles.eyebrow}>당신의 편안한 밤을 위해</p>
        <h1>온밤을 시작하기 전,<br />동의가 필요해요</h1>
        <p className={styles.description}>안심하고 마음을 나눌 수 있도록<br />아래 내용을 확인해 주세요.</p>
      </div>

      <form className={styles.form} onSubmit={submit}>
        <label className={styles.all}>
          <input
            ref={(element) => {
              if (element) element.indeterminate = checked.length > 0 && !allChecked
            }}
            type="checkbox" checked={allChecked}
            onChange={() => setChecked(allChecked ? [] : agreements.map((item) => item.id))}
          />
          <span><strong>전체 동의하기</strong><small>선택 항목에 대한 동의도 포함됩니다.</small></span>
        </label>

        <fieldset className={styles.agreements}>
          <legend className="sr-only">서비스 이용 동의 항목</legend>
          {agreements.map((item) => (
            <div className={styles.item} key={item.id}>
              <label className={styles.itemLabel}>
                <input type="checkbox" checked={checked.includes(item.id)} onChange={() => toggle(item.id)} />
                <span><span className={item.required ? styles.required : styles.optional}>[{item.required ? '필수' : '선택'}]</span> {item.title}</span>
              </label>
              <p className={styles.itemDescription}>{item.description}</p>
              <details className={styles.details}>
                <summary>{item.title} 내용 보기</summary>
                <p>{item.detail}</p>
              </details>
            </div>
          ))}
        </fieldset>

        <footer className={styles.footer}>
          <p id="consent-help" aria-live="polite">{canContinue ? '이제 나만의 밤토리를 만나러 가볼까요?' : '필수 항목에 동의하면 다음으로 진행할 수 있어요.'}</p>
          <PrimaryButton type="submit" disabled={!canContinue} aria-describedby="consent-help">동의하고 계속하기</PrimaryButton>
          <span className={styles.optionalNote}>선택 항목에 동의하지 않아도 이용할 수 있어요.</span>
        </footer>
      </form>
    </main>
  )
}
