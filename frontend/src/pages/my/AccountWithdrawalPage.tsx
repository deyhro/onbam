import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeftIcon } from '../../components/common/icons'
import PrimaryButton from '../../components/common/PrimaryButton'
import { ROUTES } from '../../constants/routes'
import { withdrawAccount } from '../../features/auth/api'
import settings from './My.module.css'
import styles from './AccountWithdrawalPage.module.css'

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
    <main className={`screen ${settings.settingsPage}`}>
      <div className={settings.settingsHeader}>
        <button
          type="button"
          aria-label="뒤로"
          className={settings.back}
          onClick={() => {
            if (confirm) navigate(-1)
            else returnToSettings()
          }}
        >
          <ChevronLeftIcon size={20} />
        </button>
        <h1 className={settings.settingsTitle}>{confirm ? '탈퇴 최종 확인' : '회원탈퇴'}</h1>
      </div>

      <div className={`${settings.settingsScroll} ${styles.content}`}>
        {confirm ? (
          <section className={styles.intro}>
            <h2>정말 탈퇴하시겠어요?</h2>
            <p>탈퇴 후에는 온밤 계정과 관련 기록을 복구할 수 없습니다.</p>
            <p>소셜 계정 자체는 삭제되지 않습니다. 탈퇴 후 같은 Google 계정으로 다시 로그인하면 새로운 온밤 계정이 생성되며, 처음 가입할 때와 같은 초기 설정부터 진행합니다.</p>
            <p>탈퇴 전 감정 대화, 수면 기록, 감정 리포트, 개인 설정 및 루틴 기록은 새 계정으로 복원되지 않습니다.</p>
          </section>
        ) : (
          <>
            <section className={styles.intro}>
              <h2>온밤을 떠나시나요?</h2>
              <p>함께한 기록이 사라질 수 있어요.<br />탈퇴 전 아래 내용을 확인해 주세요.</p>
            </section>

            <section className={`${settings.sectionBox} ${styles.card}`}>
              <h3>회원탈퇴 시 삭제되는 정보</h3>
              <p>아래 항목은 삭제 범위 확인 대상입니다. 실제 삭제 범위와 보관 기준은 기능 제공 전에 확정됩니다.</p>
              <ul>
                <li>온밤 계정 및 프로필 정보</li>
                <li>AI 감정 대화 기록</li>
                <li>감정 분석 및 리포트 기록</li>
                <li>수면 기록 및 수면 만족도</li>
                <li>개인 맞춤 설정 및 루틴 기록</li>
              </ul>
            </section>

            <div className={styles.notes}>
              <p>회원탈퇴 시 삭제된 온밤 계정과 관련 기록은 복구할 수 없습니다. 단, 법령에 따라 보관이 필요한 정보는 관련 기준에 따라 별도 보관될 수 있습니다.</p>
              <p>회원탈퇴는 온밤 서비스 이용 계정을 삭제하는 것으로, 연결된 Google 소셜 계정 자체가 삭제되는 것은 아닙니다.</p>
            </div>
          </>
        )}

        <div className={styles.actions}>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => setChecked(event.currentTarget.checked)}
            />
            {confirm ? '데이터 삭제 및 복구 불가 내용을 이해했습니다.' : '회원탈퇴 안내 사항을 확인했습니다.'}
          </label>
          <PrimaryButton
            className={confirm ? styles.danger : undefined}
            disabled={!checked || submitting}
            onClick={() => void continueWithdrawal()}
          >
            {confirm ? '회원탈퇴' : '회원탈퇴 계속하기'}
          </PrimaryButton>
          {confirm && (
            <div role="status" className={styles.status}>
              {failed && '회원탈퇴에 실패했어요. 잠시 후 다시 시도해 주세요.'}
            </div>
          )}
          <PrimaryButton variant="ghost" onClick={returnToSettings}>
            {confirm ? '계속 이용하기' : '취소하고 돌아가기'}
          </PrimaryButton>
        </div>
      </div>
    </main>
  )
}
