/**
 * [pages/my/AccountWithdrawalPage.tsx] 회원탈퇴 안내 · 탈퇴 최종 확인 (디자인 시트 v3)
 * - 카드 · 점 목록 없이 선으로 나눈 줄. 확인 체크를 해야 탈퇴 쪽 버튼이 눌림
 * - 아래 버튼: 머무르는 쪽(취소하고 돌아가기 / 계속 이용하기)이 남색 주 버튼,
 *   탈퇴로 가는 쪽(다음 / 회원탈퇴)은 그 아래 글자 버튼. 최종 '회원탈퇴'는 빨간 글자
 * - 최종 확인: DELETE /api/users/{userId} → 성공하면 토큰이 지워지고 로그인 화면으로
 */
import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeftIcon } from '../../components/common/icons'
import PrimaryButton from '../../components/common/PrimaryButton'
import { ROUTES } from '../../constants/routes'
import { withdrawAccount } from '../../features/auth/api'
import styles from './AccountWithdrawalPage.module.css'

// 체크 표시 (흰 V)
const CheckMark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

// 탈퇴하면 지워지는 기록
const DELETED = ['온밤 계정과 프로필', '밤토리와 나눈 대화', '감정 분석과 리포트', '수면 기록과 수면 만족도', '설정과 루틴 기록']

export default function AccountWithdrawalPage({ confirm = false }: { confirm?: boolean }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [checked, setChecked] = useState(false)
  const [failed, setFailed] = useState(false) // 탈퇴 요청이 실패했는지 (실패 문구 표시용)
  const [submitting, setSubmitting] = useState(false) // 탈퇴 요청 중이면 버튼을 막음

  if (confirm && state?.acknowledgedGuide !== true) {
    return <Navigate to={ROUTES.ACCOUNT_WITHDRAWAL} replace />
  }

  const fromSettings = state?.fromSettings === true

  function returnToSettings() {
    if (fromSettings) navigate(confirm ? -2 : -1)
    else navigate(ROUTES.SETTINGS, { replace: true })
  }

  async function continueWithdrawal() {
    if (!confirm) {
      navigate(ROUTES.ACCOUNT_WITHDRAWAL_CONFIRM, { state: { fromSettings, acknowledgedGuide: true } })
      return
    }
    // 최종 확인: DELETE /api/users/{userId} → 성공하면 토큰이 지워지고 로그인 화면으로
    setSubmitting(true)
    setFailed(false)
    try {
      await withdrawAccount()
      navigate(ROUTES.LOGIN, { replace: true })
    } catch (error) {
      console.error('회원탈퇴 실패', error)
      setFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className={`screen ${styles.page}`}>
      <header className={styles.header}>
        <button
          type="button"
          aria-label="뒤로"
          className={styles.back}
          onClick={() => {
            if (confirm) navigate(-1)
            else returnToSettings()
          }}
        >
          <ChevronLeftIcon size={22} />
        </button>
        <span className={styles.headerTitle}>{confirm ? '탈퇴 최종 확인' : '회원탈퇴'}</span>
      </header>

      <div className={styles.content}>
        {confirm ? (
          <>
            <h1 className={styles.title}>정말 탈퇴하시겠어요?</h1>
            <p className={styles.lead}>탈퇴하면 온밤 계정과 모든 기록이<br />바로 지워지고 복구할 수 없어요.</p>
            {/* 알아둘 점: 짧은 줄 두 개 */}
            <ul className={`${styles.list} ${styles.notes}`}>
              <li>같은 계정으로 다시 로그인하면 새 계정으로 처음부터 시작해요.</li>
              <li>예전 대화 · 수면 기록 · 리포트는 새 계정으로 옮겨지지 않아요.</li>
            </ul>
          </>
        ) : (
          <>
            <h1 className={styles.title}>온밤을 떠나시나요?</h1>
            <p className={styles.lead}>탈퇴하면 아래 기록이 모두 지워지고<br />다시 되돌릴 수 없어요.</p>
            <p className={styles.listTitle}>지워지는 기록</p>
            <ul className={styles.list}>
              {DELETED.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <p className={styles.footnote}>연결된 카카오 · 구글 계정 자체는 지워지지 않아요.</p>
          </>
        )}

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            className="sr-only"
            checked={checked}
            onChange={(event) => setChecked(event.currentTarget.checked)}
          />
          <span className={`${styles.box} ${checked ? styles.boxOn : ''}`} aria-hidden="true">{checked && <CheckMark />}</span>
          {confirm ? '기록이 지워지고 복구할 수 없다는 걸 이해했어요.' : '안내 내용을 확인했어요.'}
        </label>
      </div>

      {/* 아래: 머무르는 쪽이 주 버튼, 탈퇴로 가는 쪽은 그 아래 글자 버튼 (확인 체크를 해야 눌림) */}
      <div className={styles.actions}>
        {confirm && (
          <div role="status" className={styles.status}>
            {failed && '회원탈퇴에 실패했어요. 잠시 후 다시 시도해 주세요.'}
          </div>
        )}
        <PrimaryButton onClick={returnToSettings}>
          {confirm ? '계속 이용하기' : '취소하고 돌아가기'}
        </PrimaryButton>
        <button
          type="button"
          className={`${styles.textButton} ${confirm ? styles.danger : ''}`}
          disabled={!checked || submitting}
          onClick={() => void continueWithdrawal()}
        >
          {confirm ? '회원탈퇴' : '다음'}
        </button>
      </div>
    </main>
  )
}
