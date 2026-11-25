/**
 * [features/settings/api.ts] 개인 설정·닉네임 서버 요청 함수 모음
 * - 백엔드에 이미 있는 API: POST·GET·PATCH /api/users/{userId}/settings (UserSettingController)
 * - 명세(PDF)에만 있는 API: PATCH /api/users/{userId} (닉네임 변경) → 백엔드 구현 필요
 * - 서버에 보내는 값: 밤토리, 취침·기상 시간, 취침·기상 알림 켜짐 여부, 음량,
 *   수면 사운드 종류 (코드 S001~S006. 서버 설정에는 '끄기'를 저장할 수 없어 끄기일 때는 보내지 않음)
 * - 서버에 보내지 않는 값 (받을 필드가 없어서 기기에만 저장):
 *   자동 종료 타이머, 요일별 시간, 알람 예외
 */
import { apiRequest, trySync } from '../../api/client'
import { BAMTORI_BY_ID, type BamtoriId } from '../../constants/bamtori'
import { getBamtori, setBamtori } from '../../store/bamtori'
import { getBedAlert, setBedAlert } from '../../store/bedAlert'
import { getSleepPlan, setSleepPlan } from '../../store/sleepPlan'
import { getWakeAlarmOn, setWakeAlarmOn } from '../../store/wakeAlarm'
import { getUserId } from '../auth/tokenStorage'
import { getSoundVolume, setSoundVolume } from './sleepSoundAudio'
import { fromNoiseCode, getWhiteNoise, isWhiteNoiseTurnedOff, saveWhiteNoise, toNoiseCode } from './whiteNoise'

/** 설정 요청 본문 (백엔드 UserSettingRequestDto 와 같은 필드. PATCH 는 보낸 필드만 바뀜) */
export type SettingsRequest = {
  characterType?: BamtoriId // DANBAM / TANBAM / KKULBAM / BYEOLBAM
  bedTime?: string // 'HH:MM' (서버 LocalTime)
  wakeupTime?: string
  noiseType?: string // 수면 사운드 코드 S001 ~ S006
  noiseVolume?: number // 0~100
  bedAlarmYn?: 'Y' | 'N'
  wakeupAlarmYn?: 'Y' | 'N'
}

/** 설정 응답 (백엔드 UserSettingResponseDto) */
export type SettingsResponse = {
  settingId: number
  userId: number
  nick: string
  characterType: string
  bedTime: string // 'HH:MM:SS'
  wakeupTime: string
  noiseType: string
  noiseVolume: number
  bedAlarmYn: 'Y' | 'N'
  wakeupAlarmYn: 'Y' | 'N'
  darkModeYn: 'Y' | 'N'
}

/** 로그인한 회원의 설정 주소 (로그인 전이면 에러) */
function settingsPath() {
  const userId = getUserId()
  if (userId == null) throw new Error('로그인 정보가 없어요')
  return `/api/users/${userId}/settings`
}

/** 서버 시간 '23:30:00' → 앱 시간 '23:30' */
function toClock(time: string) {
  return time.slice(0, 5)
}

/** 지금 기기에 저장된 값으로 설정 요청 본문을 만듦 */
export function buildSettingsRequest(): SettingsRequest {
  const plan = getSleepPlan()
  return {
    characterType: getBamtori(),
    bedTime: plan.bed,
    wakeupTime: plan.wake,
    // 끄기면 코드가 없으므로 빼고 보냄 (PATCH 는 보낸 필드만 바뀌므로 서버의 이전 사운드가 그대로 남음)
    noiseType: toNoiseCode(getWhiteNoise()) ?? undefined,
    noiseVolume: Math.round(getSoundVolume()),
    bedAlarmYn: getBedAlert() ? 'Y' : 'N',
    wakeupAlarmYn: getWakeAlarmOn() ? 'Y' : 'N',
  }
}

/** 설정 조회: GET /api/users/{userId}/settings (설정이 없으면 404 ApiError) */
export function getSettings() {
  return apiRequest<SettingsResponse>(settingsPath())
}

/** 온보딩 끝에서 설정 처음 만들기: POST /api/users/{userId}/settings (이미 있으면 409 ApiError) */
export function createSettings() {
  return apiRequest<SettingsResponse>(settingsPath(), {
    method: 'POST',
    body: JSON.stringify(buildSettingsRequest()),
  })
}

/** 서버에서 받은 설정을 기기 저장값에 반영 (다른 폰에서 로그인해도 같은 설정이 보이도록) */
export function applySettingsToDevice(settings: SettingsResponse) {
  if (settings.characterType in BAMTORI_BY_ID) setBamtori(settings.characterType as BamtoriId)
  const plan = getSleepPlan()
  const bed = toClock(settings.bedTime)
  const wake = toClock(settings.wakeupTime)
  // 시간이 같으면 건드리지 않음 (기기에만 있는 요일별 시간이 지워지지 않도록)
  if (plan.bed !== bed || plan.wake !== wake) setSleepPlan({ bed, wake })
  setBedAlert(settings.bedAlarmYn === 'Y')
  setWakeAlarmOn(settings.wakeupAlarmYn === 'Y')
  setSoundVolume(settings.noiseVolume)
  // 수면 사운드: 서버 코드를 한글 이름으로 바꿔 반영. 이 기기에서 직접 '끄기'를 고른 경우는 그대로 둠
  // (서버는 끄기를 저장할 수 없어서, 반영하면 끈 소리가 다시 켜지기 때문)
  const sound = fromNoiseCode(settings.noiseType)
  if (sound && !isWhiteNoiseTurnedOff()) saveWhiteNoise(sound)
}

/** 서버 설정을 받아 기기에 반영 (실패하면 기기 값 그대로 사용) */
export async function loadSettingsFromServer() {
  const settings = await trySync(getSettings)
  if (settings) applySettingsToDevice(settings)
  return settings
}

let syncTimer: number | undefined

/**
 * 기기 설정이 바뀐 뒤 서버에도 저장: PATCH /api/users/{userId}/settings
 * - 음량 슬라이더처럼 연속으로 바뀌는 값 때문에 0.6초 동안 더 바뀌지 않으면 한 번만 보냄
 * - 서버가 꺼져 있어도 기기에는 이미 저장되어 있으므로 앱은 그대로 동작
 */
export function syncSettings() {
  window.clearTimeout(syncTimer)
  syncTimer = window.setTimeout(() => {
    void trySync(() =>
      apiRequest<SettingsResponse>(settingsPath(), { method: 'PATCH', body: JSON.stringify(buildSettingsRequest()) }),
    )
  }, 600)
}

/** 닉네임 변경: PATCH /api/users/{userId} (명세에만 있는 API → 서버에 없으면 기기에만 저장됨) */
export function syncNickname(nick: string) {
  const userId = getUserId()
  if (userId == null) return Promise.resolve(null)
  return trySync(() => apiRequest<unknown>(`/api/users/${userId}`, { method: 'PATCH', body: JSON.stringify({ nick }) }))
}
