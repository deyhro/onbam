/**
 * [features/settings/api.ts] 개인 설정·닉네임 서버 요청 함수 모음
 * - 백엔드에 이미 있는 API: POST·GET·PATCH /api/users/{userId}/settings (UserSettingController)
 * - PATCH /api/users/{userId}로 닉네임 변경
 * - 서버에 보내는 값: 밤토리, 취침·기상 시간, 요일별 취침·기상 시간(월~일 7칸), 취침·기상 알림 켜짐 여부, 음량,
 *   수면 사운드 종류 (코드 S001~S006. 서버 설정에는 '끄기'를 저장할 수 없어 끄기일 때는 보내지 않음),
 *   기상 알람음 이름 (주소는 휴대폰마다 달라서 이름만. 빈 값 = 기본 알람음)
 *   · 수면 시간 팝업에서 고른 요일(selectedDays)은 따로 보내지 않고, 고르지 않은 요일을 요일별 시간의 null 로 보냄
 * - 서버에 보내지 않는 값 (받을 필드가 없어서 기기에만 저장):
 *   자동 종료 타이머, 알람 예외
 * - '아직 서버에 못 올린 설정' 메모(onbam.settingsPending):
 *   설정을 바꾸면 먼저 메모를 남기고, 서버 저장이 성공하면 지움.
 *   메모가 있는 동안에는 서버 값으로 기기 값을 덮어쓰지 않고, 기기 값을 서버로 다시 올림
 *   (저장 전에 앱을 닫았거나 연결이 끊겨도 바꾼 값이 사라지지 않도록)
 */
import { ApiError, apiRequest, trySync } from '../../api/client'
import { BAMTORI_BY_ID, type BamtoriId } from '../../constants/bamtori'
import { applyAlarmSoundName, getAlarmSoundName } from '../../native/wakeAlarm'
import { getBamtori, setBamtori } from '../../store/bamtori'
import { getBedAlert, setBedAlert } from '../../store/bedAlert'
import { applyServerNickname } from '../../store/nickname'
import { ALL_DAYS, alarmDays, getSleepPlan, setSleepPlan } from '../../store/sleepPlan'
import { getWakeAlarmOn, setWakeAlarmOn } from '../../store/wakeAlarm'
import { getAccessToken, getUserId } from '../auth/tokenStorage'
import { getSoundVolume, setSoundVolume } from './sleepSoundAudio'
import { fromNoiseCode, getWhiteNoise, isWhiteNoiseTurnedOff, saveWhiteNoise, toNoiseCode } from './whiteNoise'

/** 설정 요청 본문 (백엔드 UserSettingRequestDto 와 같은 필드. PATCH 는 보낸 필드만 바뀜) */
export type SettingsRequest = {
  characterType?: BamtoriId // DANBAM / TANBAM / KKULBAM / BYEOLBAM
  bedTime?: string // 'HH:MM' (서버 LocalTime)
  wakeupTime?: string
  bedTimes?: (string | null)[] // 요일별 취침 시간 (월~일 7칸, 'HH:MM', 고르지 않은 요일 = null = 알람 없음)
  wakeupTimes?: (string | null)[] // 요일별 기상 시간 (월~일 7칸, 'HH:MM', 고르지 않은 요일 = null = 알람 없음)
  noiseType?: string // 수면 사운드 코드 S001 ~ S006
  noiseVolume?: number // 0~100
  bedAlarmYn?: 'Y' | 'N'
  wakeupAlarmYn?: 'Y' | 'N'
  wakeupSound?: string // 기상 알람음 이름 ('' = 기본 알람음, 안 보내면 그대로)
}

/** 설정 응답 (백엔드 UserSettingResponseDto) */
export type SettingsResponse = {
  settingId: number
  userId: number
  nick: string
  characterType: string
  bedTime: string // 'HH:MM:SS'
  wakeupTime: string
  bedTimes: (string | null)[] // 요일별 취침 시간 (월~일 7칸, null = 서버에서 알람 없는 요일)
  wakeupTimes: (string | null)[]
  noiseType: string
  noiseVolume: number
  bedAlarmYn: 'Y' | 'N'
  wakeupAlarmYn: 'Y' | 'N'
  wakeupSound?: string // 기상 알람음 이름 ('' = 기본 알람음)
  darkModeYn: 'Y' | 'N'
}

/** 로그인한 회원의 설정 주소 (로그인 전이면 에러) */
function settingsPath() {
  const userId = getUserId()
  if (userId == null) throw new Error('로그인 정보가 없어요.')
  return `/api/users/${userId}/settings`
}

/** 서버 시간 '23:30:00' → 앱 시간 '23:30' */
function toClock(time: string) {
  return time.slice(0, 5)
}

// 'HH:MM' 형식 검사 (store/sleepPlan.ts 와 같은 규칙. 형식이 틀리면 setSleepPlan 이 저장을 거절함)
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * 서버 요일별 시간(7칸) → 기기 요일별 시간(7칸)
 * - null 칸(서버에서 알람 없는 요일)은 대표 시간(fallback)으로 채움 (울릴지 말지는 toSelectedDays 의 고른 요일로 따로 기억)
 * - 7칸이 아니거나 형식이 틀리면 undefined (요일별 시간은 반영하지 않음)
 */
function toDeviceDays(times: (string | null)[] | undefined, fallback: string): string[] | undefined {
  if (!Array.isArray(times) || times.length !== 7) return undefined
  const days = times.map((time) => (time ? toClock(time) : fallback))
  return days.every((day) => CLOCK.test(day)) ? days : undefined
}

/**
 * 서버 요일별 시간(7칸) → 고른 요일(알람 요일) 번호
 * - 취침 · 기상 모두 시간이 있는 요일만 고른 요일 (null = 알람 없는 요일)
 * - 7칸이 아니거나 고른 요일이 하나도 없으면 undefined (기기의 고른 요일은 그대로 둠)
 */
function toSelectedDays(bedTimes: (string | null)[] | undefined, wakeupTimes: (string | null)[] | undefined) {
  if (!Array.isArray(bedTimes) || !Array.isArray(wakeupTimes) || bedTimes.length !== 7 || wakeupTimes.length !== 7) return undefined
  const days = ALL_DAYS.filter((day) => bedTimes[day] != null && wakeupTimes[day] != null)
  return days.length > 0 ? days : undefined
}

/** 두 요일별 시간 목록이 같은지 (7칸을 한 줄 글자로 이어 붙여 비교) */
function sameDays(a: string[], b: string[]) {
  return a.join() === b.join()
}

/** 두 고른 요일 목록이 같은지 (고른 순서와 상관없이 비교) */
function sameSelection(a: number[], b: number[]) {
  return [...a].sort().join() === [...b].sort().join()
}

/** 지금 기기에 저장된 값으로 설정 요청 본문을 만듦 */
export function buildSettingsRequest(): SettingsRequest {
  const plan = getSleepPlan()
  return {
    characterType: getBamtori(),
    bedTime: plan.bed,
    wakeupTime: plan.wake,
    // 요일별 시간: 기기에 없으면(요일별로 바꾼 적 없음) 대표 시간 7칸
    //   고르지 않은 요일은 null (= 그 요일 알람 없음, 취침 · 기상 같은 요일)
    bedTimes: alarmDays(plan.bedDays ?? Array(7).fill(plan.bed), plan.selectedDays),
    wakeupTimes: alarmDays(plan.wakeDays ?? Array(7).fill(plan.wake), plan.selectedDays),
    // 끄기면 코드가 없으므로 빼고 보냄 (PATCH 는 보낸 필드만 바뀌므로 서버의 이전 사운드가 그대로 남음)
    noiseType: toNoiseCode(getWhiteNoise()) ?? undefined,
    noiseVolume: Math.round(getSoundVolume()),
    bedAlarmYn: getBedAlert() ? 'Y' : 'N',
    wakeupAlarmYn: getWakeAlarmOn() ? 'Y' : 'N',
    wakeupSound: getAlarmSoundName(),
  }
}

/** 설정 조회: GET /api/users/{userId}/settings (설정이 없으면 404 ApiError) */
let nicknameWriteVersion = 0
let pendingNicknameWrites = 0

export async function getSettings() {
  const writeVersion = nicknameWriteVersion
  const canRefreshNickname = pendingNicknameWrites === 0
  const settings = await apiRequest<SettingsResponse>(settingsPath())
  if (canRefreshNickname && writeVersion === nicknameWriteVersion) {
    applyServerNickname(settings.userId, settings.nick)
  }
  return settings
}

/**
 * 온보딩 끝에서 설정 처음 만들기: POST /api/users/{userId}/settings (이미 있으면 409 ApiError)
 * - 설문에는 알람음 고르기가 없으므로 기본 알람음('')으로 시작 (이 휴대폰을 쓰던 앞 계정의 알람음이 따라오지 않도록)
 */
export async function createSettings() {
  const settings = await apiRequest<SettingsResponse>(settingsPath(), {
    method: 'POST',
    body: JSON.stringify({ ...buildSettingsRequest(), wakeupSound: '' }),
  })
  applyAlarmSoundName('')
  return settings
}

// ===== '아직 서버에 못 올린 설정' 메모 =====
// 기기 저장소(localStorage)에 { userId: 회원 번호, version: 몇 번째 변경인지 } 를 남김
// - userId 를 같이 적는 이유 : 로그아웃해도 기기 설정은 남아 있어서, 다른 계정으로 로그인했을 때
//   앞 계정이 바꾼 값을 새 계정 서버에 올리지 않도록
// - version : 서버 저장 중에 또 바뀌었으면 메모를 지우지 않기 위해 (마지막 변경까지 올라가야 지움)
const PENDING_KEY = 'onbam.settingsPending'
const MIGRATED_KEY = 'onbam.settingsMigrated' // 기존 회원 한 번 올리기를 이미 했는지
const SLEEP_PLAN_KEY = 'onbam.sleepPlan' // store/sleepPlan.ts 의 저장 키와 같음 (수면 시간이 저장돼 있는지 확인용)

type PendingSync = { userId: number; version: number }

/** 메모 읽기 (없거나 모양이 이상하면 null) */
function readPending(): PendingSync | null {
  try {
    const raw = localStorage.getItem(PENDING_KEY)
    const saved = raw ? (JSON.parse(raw) as Partial<PendingSync>) : null
    return saved && typeof saved.userId === 'number' && typeof saved.version === 'number'
      ? { userId: saved.userId, version: saved.version }
      : null
  } catch {
    return null
  }
}

/** 메모 남기기 → 이번 변경의 version 을 돌려줌 */
function markPending(userId: number) {
  const version = (readPending()?.version ?? 0) + 1
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify({ userId, version }))
  } catch {
    // 저장이 막혀 있으면 메모 없이 지금처럼 동작
  }
  return version
}

/** 메모 지우기 (그사이에 또 바뀌어서 version 이 달라졌으면 지우지 않음) */
function clearPending(version: number) {
  if (readPending()?.version !== version) return
  try {
    localStorage.removeItem(PENDING_KEY)
  } catch {
    // 무시
  }
}

/**
 * 기기 설정을 서버에 올림: PATCH /api/users/{userId}/settings
 * - 성공 → 메모 지움
 * - 서버가 거절(400 값이 잘못됨 · 403 남의 정보 · 404 설정 없음) → 다시 보내도 똑같이 거절되므로 메모 지움
 *   (안 지우면 계속 거절당할 요청만 보내고 서버 값을 영영 못 받음)
 * - 그 밖의 실패(연결 실패 · 서버 꺼짐 · 500번대 · 401 로그인 만료) → 메모를 남겨 다음에 다시 올림
 */
async function pushSettings(version: number) {
  if (!getAccessToken()) return // 로그인 전이면 보내지 않음 (메모는 남김)
  try {
    await apiRequest<SettingsResponse>(settingsPath(), { method: 'PATCH', body: JSON.stringify(buildSettingsRequest()) })
    clearPending(version)
  } catch (error) {
    if (error instanceof ApiError && [400, 403, 404].includes(error.status)) clearPending(version)
    console.warn('[api] 설정 서버 저장 실패:', error)
  }
}

/** 서버에서 받은 설정을 기기 저장값에 반영 (다른 폰에서 로그인해도 같은 설정이 보이도록) */
export function applySettingsToDevice(settings: SettingsResponse) {
  // 이 회원이 바꾼 값을 아직 서버에 못 올렸으면 → 서버 값으로 덮어쓰지 않고, 기기 값을 서버로 다시 올림
  const pending = readPending()
  if (pending && pending.userId === getUserId()) {
    void pushSettings(pending.version)
    return
  }

  if (settings.characterType in BAMTORI_BY_ID) setBamtori(settings.characterType as BamtoriId)
  const plan = getSleepPlan()
  const bed = toClock(settings.bedTime)
  const wake = toClock(settings.wakeupTime)
  // 요일별 시간 (null 칸은 대표 시간으로 채움, 형식이 틀리면 undefined)
  const bedDays = toDeviceDays(settings.bedTimes, bed)
  const wakeDays = toDeviceDays(settings.wakeupTimes, wake)
  // 고른 요일 (서버에서 null 이 아닌 요일 = 알람 요일)
  const selectedDays = toSelectedDays(settings.bedTimes, settings.wakeupTimes)
  // 기기의 요일별 시간 (요일별로 바꾼 적 없으면 대표 시간 7칸)
  const deviceBedDays = plan.bedDays ?? Array(7).fill(plan.bed)
  const deviceWakeDays = plan.wakeDays ?? Array(7).fill(plan.wake)
  // 시간이나 고른 요일이 하나라도 다를 때만 저장 (같으면 그대로 둬서 알람을 괜히 다시 예약하지 않음)
  //   요일별 시간을 못 받았으면(undefined) 대표 시간만 비교하고, 기기의 요일별 시간 · 고른 요일은 그대로 둠
  const changed =
    plan.bed !== bed ||
    plan.wake !== wake ||
    (bedDays !== undefined && !sameDays(bedDays, deviceBedDays)) ||
    (wakeDays !== undefined && !sameDays(wakeDays, deviceWakeDays)) ||
    (selectedDays !== undefined && !sameSelection(selectedDays, plan.selectedDays ?? ALL_DAYS))
  // selectedDays 가 undefined 면 넘기지 않음 (넘기면 기기의 고른 요일이 지워짐)
  if (changed) setSleepPlan({ bed, wake, bedDays, wakeDays, ...(selectedDays && { selectedDays }) })
  setBedAlert(settings.bedAlarmYn === 'Y')
  setWakeAlarmOn(settings.wakeupAlarmYn === 'Y')
  // 기상 알람음: 같은 이름의 소리를 이 휴대폰에서 찾아 적용 (없으면 기본 알람음)
  if (settings.wakeupSound != null) applyAlarmSoundName(settings.wakeupSound)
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
 * - 먼저 '아직 서버에 못 올린 설정' 메모를 남김 → 0.6초 안에 앱을 닫아도 다음에 켤 때 다시 올림
 * - 음량 슬라이더처럼 연속으로 바뀌는 값 때문에 0.6초 동안 더 바뀌지 않으면 한 번만 보냄
 * - 서버가 꺼져 있어도 기기에는 이미 저장되어 있으므로 앱은 그대로 동작
 */
export function syncSettings() {
  const userId = getUserId()
  if (userId == null) return // 로그인 전이면 보낼 곳이 없음 (예전 trySync 와 같은 동작)
  const version = markPending(userId)
  window.clearTimeout(syncTimer)
  syncTimer = window.setTimeout(() => void pushSettings(version), 600)
}

/**
 * 기존 회원 한 번만 올리기 (앱이 켜질 때 이 파일을 처음 불러오면서 실행)
 * - 예전 서버는 설문에서 고른 값을 버리고 기본값으로 저장했음 → 서버 값을 그대로 받으면 기기의 진짜 값이 사라짐
 * - 그래서 로그인되어 있고 기기에 수면 시간이 저장돼 있으면, 메모를 남겨 기기 값을 서버로 한 번 올림
 * - 로그아웃 상태면 올리지 않음 (다음에 어떤 계정이 로그인할지 모르기 때문)
 * - 어느 경우든 '했음' 표시를 남겨서 다시는 실행되지 않음
 */
function migrateExistingSettingsOnce() {
  try {
    if (localStorage.getItem(MIGRATED_KEY)) return
    const userId = getUserId()
    if (userId != null && localStorage.getItem(SLEEP_PLAN_KEY) !== null) markPending(userId)
    localStorage.setItem(MIGRATED_KEY, 'Y')
  } catch {
    // 저장소를 못 쓰면 건너뜀
  }
}
migrateExistingSettingsOnce()

/** 닉네임 변경: PATCH /api/users/{userId} */
export async function syncNickname(nick: string) {
  const userId = getUserId()
  if (userId == null) return null
  const writeVersion = ++nicknameWriteVersion
  pendingNicknameWrites++
  try {
    const profile = await trySync(() => apiRequest<Pick<SettingsResponse, 'userId' | 'nick'>>(
      `/api/users/${userId}`, { method: 'PATCH', body: JSON.stringify({ nick }) },
    ))
    if (profile && profile.userId === userId && writeVersion === nicknameWriteVersion) {
      applyServerNickname(profile.userId, profile.nick)
    }
    return profile
  } finally {
    pendingNicknameWrites--
  }
}
