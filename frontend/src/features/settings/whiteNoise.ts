/**
 * [features/settings/whiteNoise.ts] 백색소음 종류
 * - 설정의 백색소음 선택 팝업에서 사용 (TODO: 수면모드 소리 재생과 연결)
 */
export const WHITE_NOISES = ['빗소리', '파도', '바람', '모닥불', '끄기'] as const
export type WhiteNoise = (typeof WHITE_NOISES)[number]
