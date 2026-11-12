/**
 * [features/onboarding/nickname.ts] 닉네임 규칙
 * - 2~10자, 한글/영문/숫자만 허용 (띄어쓰기·특수문자 불가)
 * - 설문 닉네임 화면과 설정의 닉네임 변경 팝업에서 함께 사용
 */
export const NICKNAME_MAX = 10

export function validateNickname(nick: string) {
  const n = Array.from(nick).length
  if (n === 0) return { ok: false, hint: '한글, 영문, 숫자만 쓸 수 있어요.', tone: 'normal' as const }
  if (n < 2) return { ok: false, hint: '2자 이상 입력해 주세요.', tone: 'error' as const }
  if (!/^[가-힣A-Za-z0-9]+$/.test(nick)) return { ok: false, hint: '띄어쓰기와 특수문자는 쓸 수 없어요.', tone: 'error' as const }
  return { ok: true, hint: '멋진 이름이에요!', tone: 'ok' as const }
}
