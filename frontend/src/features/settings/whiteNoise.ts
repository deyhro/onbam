/**
 * [features/settings/whiteNoise.ts] 백색소음 종류
 * - 설정의 수면 사운드 선택값을 기기에 저장
 */
export const WHITE_NOISES = [
  '강의실의 타이핑 소리',
  '바스락 낙엽 소리',
  '싱잉볼 울림',
  '차 안의 빗소리',
  '처마 밑 빗소리',
  '잔잔한 파도 소리',
] as const
export type WhiteNoise = (typeof WHITE_NOISES)[number] | '끄기'

const STORAGE_KEY = 'onbam.sleepSound'
let current: WhiteNoise = '끄기'

export function getWhiteNoise(): WhiteNoise {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === '끄기' || WHITE_NOISES.some((sound) => sound === saved)) {
      return saved as WhiteNoise
    }
  } catch {
    // 저장소를 사용할 수 없으면 이번 실행의 선택값을 유지한다.
  }
  return current
}

export function saveWhiteNoise(sound: WhiteNoise) {
  current = sound
  try {
    localStorage.setItem(STORAGE_KEY, sound)
  } catch {
    // 저장소를 사용할 수 없어도 이번 실행에서는 선택값을 유지한다.
  }
}
