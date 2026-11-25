/**
 * [features/settings/whiteNoise.ts] 백색소음 종류
 * - 설정의 수면 사운드 선택값을 기기에 저장
 * - 기기에는 한글 이름으로 저장하고, 서버에 보낼 때만 코드(S001~S006)로 바꿈 (끄기는 null)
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

/** 서버(백엔드 noiseType)에 보내는 수면 사운드 코드. 순서는 백엔드 UserSettingEntity 주석과 같음 */
const WHITE_NOISE_CODES: Record<(typeof WHITE_NOISES)[number], string> = {
  '강의실의 타이핑 소리': 'S001',
  '바스락 낙엽 소리': 'S002',
  '싱잉볼 울림': 'S003',
  '차 안의 빗소리': 'S004',
  '처마 밑 빗소리': 'S005',
  '잔잔한 파도 소리': 'S006',
}

/** 한글 이름 → 서버 코드 (예: '처마 밑 빗소리' → 'S005'). 끄기는 서버에 null 로 보냄 */
export function toNoiseCode(sound: WhiteNoise): string | null {
  return sound === '끄기' ? null : WHITE_NOISE_CODES[sound]
}

/** 서버 코드 → 한글 이름 (예: 'S005' → '처마 밑 빗소리'). 모르는 코드나 null 이면 null */
export function fromNoiseCode(code: string | null | undefined): WhiteNoise | null {
  const found = WHITE_NOISES.find((sound) => WHITE_NOISE_CODES[sound] === code)
  return found ?? null
}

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

/** 사용자가 이 기기에서 직접 '끄기'를 골라 둔 상태인지 (아무것도 안 골랐으면 false) */
export function isWhiteNoiseTurnedOff(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '끄기'
  } catch {
    return current === '끄기'
  }
}

export function saveWhiteNoise(sound: WhiteNoise) {
  current = sound
  try {
    localStorage.setItem(STORAGE_KEY, sound)
  } catch {
    // 저장소를 사용할 수 없어도 이번 실행에서는 선택값을 유지한다.
  }
}
