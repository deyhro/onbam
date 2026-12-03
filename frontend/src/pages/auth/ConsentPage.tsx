/**
 * [pages/auth/ConsentPage.tsx] 약관 동의 화면 (디자인 시트 v3 · 약관 동의)
 * - 필수 3개(이용약관 · 개인정보 · 민감정보)에 모두 체크해야 '동의하고 계속하기'가 눌림
 * - 각 줄 오른쪽 꺾쇠(>)를 누르면 그 항목의 세부 내용 화면 (주소 /consent?doc=terms 처럼 바뀜)
 *   · 같은 화면 안에서 주소만 바뀌므로 체크해 둔 값은 그대로 남음
 *   · 세부 화면의 '동의하기' → 그 항목을 체크하고 동의 화면으로 돌아감
 *   · 안드로이드 뒤로가기 / 왼쪽 위 화살표 → 체크 없이 동의 화면으로 돌아감
 * - 설정의 '서비스 이용약관' → /consent?doc=terms (state.readOnly) : 약관 전문을 읽기만 (동의 버튼 없음)
 * - 설정 '화면 테스트'의 '약관 동의 화면' → /consent (state.test) : 화면 · 체크 · 세부 내용은 가입 때와 똑같고,
 *   '동의하고 계속하기'와 왼쪽 위 화살표는 저장 없이 설정으로 돌아감 (초기설정으로 이어지지 않음)
 */
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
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
    // 서비스 이용약관 초안 (정식 약관이 확정되면 이 내용을 바꾸면 됨)
    items: [
      { term: '제1조 (목적)', text: '이 약관은 온밤(이하 "서비스")을 이용하는 회원과 서비스 운영자 사이의 권리, 의무 및 책임 사항을 정하는 것을 목적으로 합니다.' },
      { term: '제2조 (용어의 뜻)', text: '"회원"은 이 약관에 동의하고 카카오 또는 구글 계정으로 가입해 서비스를 이용하는 사람을 말합니다. "밤토리"는 서비스 안에서 회원과 대화하는 AI 캐릭터를 말합니다. "기록"은 회원이 남긴 수면 시간, 수면 만족도, 루틴 실천, 대화 내용과 감정 분석 결과를 말합니다.' },
      { term: '제3조 (약관의 효력과 변경)', text: '이 약관은 회원이 동의한 때부터 효력이 생깁니다. 약관을 바꿀 때에는 바뀌는 내용과 적용일을 적용일 7일 전부터 앱 안에서 알립니다. 회원에게 불리하게 바뀌는 경우에는 30일 전부터 알립니다.' },
      { term: '제4조 (제공하는 서비스)', text: '서비스는 취침 · 기상 시간 설정과 알림, 취침 · 기상 루틴, 밤토리와의 음성 · 텍스트 대화, 수면 사운드, 감정 · 수면 리포트를 제공합니다. 서비스의 내용은 운영 상황에 따라 바뀔 수 있습니다.' },
      { term: '제5조 (회원 가입과 계정)', text: '회원은 카카오 또는 구글 계정으로 가입합니다. 회원은 자신의 계정을 다른 사람이 쓰지 않도록 관리해야 하며, 다른 사람의 계정으로 서비스를 이용해서는 안 됩니다.' },
      { term: '제6조 (AI 대화와 감정 분석)', text: '밤토리의 응답과 감정 분석 결과는 AI가 만든 것으로, 정확하지 않거나 회원의 실제 상태와 다를 수 있습니다. 서비스는 의료 행위가 아니며 진단, 치료, 상담을 대신하지 않습니다. 건강에 관한 결정은 반드시 전문가와 상의해 주세요.' },
      { term: '제7조 (위기 상황 안내)', text: '스스로를 해치고 싶은 생각이 들거나 위험한 상황이라면 서비스 대신 바로 도움을 요청해 주세요. 자살예방상담전화 109, 정신건강위기상담전화 1577-0199에서 24시간 상담할 수 있으며, 긴급한 경우 112 또는 119에 연락해 주세요.' },
      { term: '제8조 (회원의 의무)', text: '회원은 법령과 이 약관을 지켜야 합니다. 서비스를 정상적으로 운영하지 못하게 하거나, 다른 사람의 정보를 몰래 쓰거나, 밤토리에게 불법적인 내용을 만들도록 요구해서는 안 됩니다.' },
      { term: '제9조 (서비스의 변경과 중단)', text: '점검, 장애, 운영상의 이유로 서비스의 전부 또는 일부를 잠시 멈추거나 바꿀 수 있습니다. 미리 알릴 수 있는 경우에는 앱 안에서 먼저 알립니다.' },
      { term: '제10조 (탈퇴와 이용 제한)', text: '회원은 언제든지 설정의 회원탈퇴에서 탈퇴할 수 있으며, 탈퇴하면 회원의 기록은 바로 삭제됩니다. 회원이 제8조를 어기면 서비스 이용을 제한할 수 있습니다.' },
      { term: '제11조 (책임의 제한)', text: '천재지변, 회원의 잘못, 회원의 기기 · 통신 환경 문제로 생긴 손해에 대해서는 책임지지 않습니다. AI 응답과 리포트를 참고해 회원이 내린 결정에 대해서도 책임지지 않습니다. 다만 서비스 운영자의 고의나 중대한 잘못으로 생긴 손해는 예외입니다.' },
      { term: '제12조 (분쟁 해결)', text: '서비스 이용과 관련해 분쟁이 생기면 서로 성실하게 협의해 해결합니다. 협의가 되지 않으면 대한민국 법을 따르며, 관할 법원은 민사소송법에서 정한 법원으로 합니다.' },
    ] as DetailItem[],
    footnote: '이 약관은 초안이며, 정식 서비스 시작 전에 확정된 내용으로 바뀔 수 있어요.',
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
  const location = useLocation()
  const readOnly = location.state?.readOnly === true // 설정에서 약관만 보러 들어온 경우
  const [fromTest] = useState(location.state?.test === true) // 설정 '화면 테스트'로 들어온 경우 (세부 내용을 봤다 와도 유지)

  function toggle(id: string) {
    setChecked((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id])
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canContinue) return
    // 설정 '화면 테스트'면 저장하지 않고 설정으로 돌아감 (초기설정으로 이어지지 않음)
    if (fromTest) {
      navigate(-1)
      return
    }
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
  // 설정의 '서비스 이용약관'으로 들어오면(state.readOnly) 읽기만: '필수 동의' 표시와 '동의하기' 버튼 없음
  if (openDoc) {
    return (
      <main className={`screen ${styles.page}`}>
        <header className={styles.header}>
          <button type="button" className={styles.back} aria-label={readOnly ? '설정으로 돌아가기' : '약관 동의로 돌아가기'} onClick={() => navigate(-1)}>
            <ChevronLeftIcon size={22} />
          </button>
        </header>
        <section className={styles.docHead}>
          {!readOnly && <span className={openDoc.required ? styles.required : styles.optional}>{openDoc.required ? '필수 동의' : '선택 동의'}</span>}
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
        {!readOnly && (
          <PrimaryButton onClick={() => {
            // 이 항목을 체크하고 동의 화면으로 (이미 체크돼 있으면 그대로)
            setChecked((current) => current.includes(openDoc.id) ? current : [...current, openDoc.id])
            navigate(-1)
          }}>동의하기</PrimaryButton>
        )}
      </main>
    )
  }

  // ── 동의 목록 화면 ──
  return (
    <main className={`screen ${styles.page}`}>
      <header className={styles.header}>
        {/* 설정 '화면 테스트'로 들어왔으면 설정으로, 아니면(가입 중) 로그인 화면으로 */}
        <button type="button" className={styles.back} aria-label={fromTest ? '설정으로 돌아가기' : '로그인 화면으로 돌아가기'}
          onClick={() => (fromTest ? navigate(-1) : navigate(ROUTES.LOGIN))}>
          <ChevronLeftIcon size={22} />
        </button>
      </header>

      {/* 제목 묶음: 장식 없이 제목이 화면의 주인공 */}
      <section className={styles.intro}>
        <p className={styles.eyebrow}>당신의 편안한 밤을 위해</p>
        <h1>온밤을 시작하기 전,<br />동의가 필요해요.</h1>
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
