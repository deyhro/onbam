/**
 * [pages/auth/ConsentPage.tsx] 약관 동의 화면 (디자인 시트 v3 · 약관 동의)
 * - 필수 3개(이용약관 · 개인정보 · 민감정보)에 모두 체크해야 '동의하고 계속하기'가 눌림
 * - 각 줄 오른쪽 꺾쇠(>)를 누르면 그 항목의 세부 내용 화면 (주소 /consent?doc=terms 처럼 바뀜)
 *   · 같은 화면 안에서 주소만 바뀌므로 체크해 둔 값은 그대로 남음
 *   · 세부 화면의 '동의하기' → 그 항목을 체크하고 동의 화면으로 돌아감
 *   · 안드로이드 뒤로가기 / 왼쪽 위 화살표 → 체크 없이 동의 화면으로 돌아감
 */
import { useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/common/icons'
import PrimaryButton from '../../components/common/PrimaryButton'
import { ROUTES } from '../../constants/routes'
import { saveConsents } from '../../features/auth/api'
import styles from './ConsentPage.module.css'

// 세부 내용의 한 칸 (제목 + 내용). 동의서 형식: 무엇을 · 왜 · 언제까지 · 거부하면
type DetailItem = { term: string; text: string }

// 동의 항목. 정식 약관 전문이 나오면 detail / items 자리에 그대로 넣으면 됨
const agreements = [
  {
    id: 'terms', required: true, title: '서비스 이용약관',
    description: '온밤의 서비스 이용에 관한 안내예요.',
    detail: '온밤은 감정 기록, AI와의 대화, 취침 전 휴식 활동을 통해 하루를 돌아보는 서비스입니다. AI의 응답은 부정확할 수 있으며, 온밤은 의료 진단이나 치료를 제공하지 않습니다.',
    items: [] as DetailItem[],
    footnote: '',
  },
  {
    id: 'privacy', required: true, title: '개인정보 수집 및 이용',
    description: '서비스 제공에 필요한 정보 이용 안내예요.',
    detail: '',
    items: [
      { term: '수집하는 정보', text: '이메일, 닉네임, 로그인 정보(카카오 · 구글 계정 식별값), 수면 시간 · 수면 만족도, 앱 설정(알람 · 수면 사운드 등)' },
      { term: '이용 목적', text: '회원 확인과 로그인, 수면 기록과 리포트 제공, 설정 저장' },
      { term: '보관 기간', text: '탈퇴하면 바로 삭제돼요.' },
      { term: '동의하지 않으면', text: '동의하지 않을 수 있어요. 다만 필수 항목이라 동의하지 않으면 온밤을 이용할 수 없어요.' },
    ],
    footnote: '밤토리와 나눈 대화와 감정 분석 결과는 민감정보 처리 동의에서 따로 안내해요.',
  },
  {
    // 민감정보(마음 · 감정에 관한 정보)는 일반 개인정보와 따로 동의받음
    id: 'sensitive', required: true, title: '민감정보 처리',
    description: '대화 속 마음과 감정 분석 결과를 다뤄요.',
    detail: '',
    items: [
      { term: '처리하는 정보', text: '밤토리와 나눈 대화 중 마음과 건강 상태가 드러나는 내용, 감정 분석 결과(감정 점수 · 긍정/부정 · 각성도)' },
      { term: '이용 목적', text: 'AI 대화 응답, 감정 분석, 감정 · 수면 리포트 제공' },
      { term: '보관 기간', text: '탈퇴하면 바로 삭제돼요.' },
      { term: '동의하지 않으면', text: '동의하지 않을 수 있어요. 다만 필수 항목이라 동의하지 않으면 온밤을 이용할 수 없어요.' },
    ],
    footnote: '',
  },
  {
    id: 'news', required: false, title: '이벤트 및 혜택 안내 수신',
    description: '새로운 소식과 혜택을 받아볼 수 있어요.',
    detail: '새로운 서비스 소식과 이벤트·혜택 안내 수신에 대한 선택 동의입니다. 동의하지 않아도 온밤의 기본 서비스를 이용할 수 있습니다.',
    items: [] as DetailItem[],
    footnote: '',
  },
] as const

// 체크 표시 (흰 V)
const CheckMark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

export default function ConsentPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [checked, setChecked] = useState<string[]>([])
  const allChecked = checked.length === agreements.length
  const someChecked = checked.length > 0 && !allChecked
  // 필수 항목이 모두 체크됐을 때만 다음으로 갈 수 있음
  const canContinue = agreements.every((item) => !item.required || checked.includes(item.id))
  // 주소의 ?doc= 값으로 지금 보고 있는 세부 내용을 찾음 (없으면 동의 목록 화면)
  const openDoc = agreements.find((item) => item.id === params.get('doc'))

  function toggle(id: string) {
    setChecked((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canContinue) return
    // 동의 내용 서버 저장 (POST /consents). 기다리지 않고 바로 다음 화면
    void saveConsents({
      termsAgreed: checked.includes('terms'),
      privacyAgreed: checked.includes('privacy'),
      sensitiveAgreed: checked.includes('sensitive'),
      newsAgreed: checked.includes('news'),
    })
    navigate(ROUTES.BAMTORI_SELECT)
  }

  // ── 세부 내용 화면 ──
  if (openDoc) {
    return (
      <main className={`screen ${styles.page}`}>
        <header className={styles.header}>
          <button type="button" className={styles.back} aria-label="약관 동의로 돌아가기" onClick={() => navigate(-1)}>
            <ChevronLeftIcon size={22} />
          </button>
        </header>
        <section className={styles.docHead}>
          <span className={openDoc.required ? styles.required : styles.optional}>{openDoc.required ? '필수 동의' : '선택 동의'}</span>
          <h1>{openDoc.title}</h1>
        </section>
        {/* 본문: 길어지면 이 부분만 스크롤 */}
        <article className={styles.doc}>
          {openDoc.detail && <p>{openDoc.detail}</p>}
          {openDoc.items.length > 0 && (
            <dl>
              {openDoc.items.map((item) => (
                <div key={item.term}><dt>{item.term}</dt><dd>{item.text}</dd></div>
              ))}
            </dl>
          )}
          {openDoc.footnote && <p className={styles.footnote}>{openDoc.footnote}</p>}
        </article>
        <PrimaryButton onClick={() => {
          // 이 항목을 체크하고 동의 화면으로 (이미 체크돼 있으면 그대로)
          setChecked((current) => current.includes(openDoc.id) ? current : [...current, openDoc.id])
          navigate(-1)
        }}>동의하기</PrimaryButton>
      </main>
    )
  }

  // ── 동의 목록 화면 ──
  return (
    <main className={`screen ${styles.page}`}>
      <header className={styles.header}>
        <button type="button" className={styles.back} aria-label="로그인 화면으로 돌아가기" onClick={() => navigate(ROUTES.LOGIN)}>
          <ChevronLeftIcon size={22} />
        </button>
      </header>

      {/* 제목 묶음: 장식 없이 제목이 화면의 주인공 */}
      <section className={styles.intro}>
        <p className={styles.eyebrow}>당신의 편안한 밤을 위해</p>
        <h1>온밤을 시작하기 전,<br />동의가 필요해요</h1>
        <p className={styles.description}>안심하고 마음을 나눌 수 있도록<br />아래 내용을 확인해 주세요.</p>
      </section>

      <form className={styles.form} onSubmit={submit}>
        {/* 목록만 스크롤 (글자를 크게 해도 버튼과 겹치지 않게) */}
        <div className={styles.list}>
          <label className={styles.all}>
            <input
              type="checkbox" className="sr-only" checked={allChecked}
              ref={(element) => { if (element) element.indeterminate = someChecked }}
              onChange={() => setChecked(allChecked ? [] : agreements.map((item) => item.id))}
            />
            {/* 상자: 전부 = V, 일부 = 가운데 줄, 없음 = 빈 상자 */}
            <span className={`${styles.box} ${checked.length > 0 ? styles.boxOn : ''}`} aria-hidden="true">
              {allChecked ? <CheckMark /> : someChecked ? <i className={styles.dash} /> : null}
            </span>
            <span className={styles.lab}><b className={styles.allTitle}>전체 동의하기</b><small>선택 항목에 대한 동의도 포함돼요.</small></span>
          </label>

          <fieldset className={styles.agreements}>
            <legend className="sr-only">서비스 이용 동의 항목</legend>
            {agreements.map((item) => {
              const on = checked.includes(item.id)
              return (
                <div className={styles.row} key={item.id}>
                  <label className={styles.rowLabel}>
                    <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(item.id)} />
                    <span className={`${styles.box} ${on ? styles.boxOn : ''}`} aria-hidden="true">{on && <CheckMark />}</span>
                    <span className={styles.lab}>
                      <b><span className={`${styles.req} ${item.required ? styles.required : styles.optional}`}>{item.required ? '필수' : '선택'}</span>{item.title}</b>
                      <small>{item.description}</small>
                    </span>
                  </label>
                  <button type="button" className={styles.more} aria-label={`${item.title} 내용 보기`}
                    onClick={() => navigate(`${ROUTES.CONSENT}?doc=${item.id}`)}>
                    <ChevronRightIcon size={18} />
                  </button>
                </div>
              )
            })}
          </fieldset>
        </div>

        {/* 아래 고정: 주 버튼만. 필수가 다 체크되기 전에는 흐리게 막힘 */}
        <PrimaryButton type="submit" disabled={!canContinue}>동의하고 계속하기</PrimaryButton>
      </form>
    </main>
  )
}
