/**
 * [native/wakeAlarm.ts] 기상 알람 (안드로이드 네이티브 플러그인 'WakeAlarm' 연결)
 * - 실제 알람은 android/app/src/main/java/com/onbam/app/alarm/ 의 자바 코드가 처리
 *   · 정한 기상 시각에 시계 앱처럼 울림 (절전 중에도 정확히, 재부팅 후에도 다시 예약)
 *   · 잠금 화면·꺼진 화면이면 앱이 화면을 켜고 기상 알람 화면을 띄움 + 알람음·진동 반복
 * - 웹(브라우저)에서는 아무 것도 하지 않음 (isRinging 은 항상 false)
 */
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { isNativeApp } from './backButton'

type Setup = { notifications: boolean; fullScreen: boolean; exactAlarm: boolean }

interface WakeAlarmPlugin {
  // 예외 설정(공휴일 · 1회 건너뛰기)은 보내지 않음 → 안드로이드 쪽은 기본값(꺼짐)으로 동작
  // weekdays · wakeWeekdays : 월~일 7칸 'HH:MM', null 인 요일은 울리지 않음
  schedule(options: { hour: number; minute: number; weekdays?: (string | null)[] }): Promise<void>
  scheduleBedReminder(options: { enabled: boolean; hour: number; minute: number; weekdays?: (string | null)[]; wake: string; wakeWeekdays?: (string | null)[] }): Promise<void>
  consumeBedReminderTap(): Promise<{ tapped: boolean }>
  cancel(): Promise<void>
  stop(): Promise<void>
  snooze(options: { minutes: number }): Promise<void>
  isRinging(): Promise<{ ringing: boolean }>
  getAlarmSounds(): Promise<{ sounds: { title: string; uri: string }[] }>
  getAlarmSound(): Promise<{ uri: string }>
  setAlarmSound(options: { uri: string }): Promise<void>
  previewAlarmSound(options: { uri: string }): Promise<void>
  stopAlarmPreview(): Promise<void>
  checkSetup(): Promise<Setup>
  openFullScreenSetting(): Promise<void>
  addListener(event: 'alarmRinging', listener: () => void): Promise<PluginListenerHandle>
  addListener(event: 'bedReminderTapped', listener: () => void): Promise<PluginListenerHandle>
}

const WakeAlarm = registerPlugin<WakeAlarmPlugin>('WakeAlarm')

/** 매일 기상 알람 예약 ('07:00'). enabled=false 면 끄기 */
let wakeCommands = Promise.resolve()

export function scheduleWakeAlarm(wake: string, enabled: boolean, weekdays?: (string | null)[]) {
  const next = wakeCommands.then(() => updateWakeAlarm(wake, enabled, weekdays))
  wakeCommands = next.catch(() => {})
  return next
}

async function updateWakeAlarm(wake: string, enabled: boolean, weekdays?: (string | null)[]) {
  if (!isNativeApp()) return
  try {
    if (!enabled) {
      await WakeAlarm.cancel()
      return
    }
    const [hour, minute] = wake.split(':').map(Number)
    await WakeAlarm.schedule({ hour, minute, weekdays })
  } catch (e) {
    console.warn('[wakeAlarm] 알람 예약 실패', e)
  }
}

export async function scheduleNativeBedReminder(bed: string, enabled: boolean, weekdays: (string | null)[] | undefined, wake: string, wakeWeekdays?: (string | null)[]) {
  if (!isNativeApp()) return
  const [hour, minute] = bed.split(':').map(Number)
  await WakeAlarm.scheduleBedReminder({ enabled, hour, minute, weekdays, wake, wakeWeekdays })
}

export function onNativeBedReminderTap(listener: () => void) {
  if (!isNativeApp()) return () => {}
  let active = true
  const consume = async () => {
    if (!active) return
    try {
      if ((await WakeAlarm.consumeBedReminderTap()).tapped) listener()
    } catch (error) {
      console.warn('[notifications] 취침 알림 열기 실패', error)
    }
  }
  const handle = WakeAlarm.addListener('bedReminderTapped', () => void consume())
  // React StrictMode may clean up its first effect before listener registration completes.
  void handle.then(() => consume())
  return () => {
    active = false
    void handle.then(listener => listener.remove())
  }
}

/** 기기 알람음 목록 (개수 제한 없음). 맨 앞은 기본 알람음(uri 빈 값). 웹에서는 기본 알람음 하나 */
export async function getAlarmSounds(): Promise<{ title: string; uri: string }[]> {
  if (!isNativeApp()) return [{ title: '기본 알람음', uri: '' }]
  try {
    return (await WakeAlarm.getAlarmSounds()).sounds
  } catch (e) {
    console.warn('[wakeAlarm] 알람음 목록 읽기 실패', e)
    return [{ title: '기본 알람음', uri: '' }]
  }
}

/** 지금 저장된 알람음 주소 (빈 값 = 기본 알람음) */
export async function getAlarmSound(): Promise<string> {
  if (!isNativeApp()) return ''
  await applyingSound // 서버에서 받은 알람음을 적용하는 중이면 끝난 뒤에 읽음
  try {
    return (await WakeAlarm.getAlarmSound()).uri
  } catch {
    return ''
  }
}

/** 알람음 고르기 (주소는 이 기기에만 저장). 빈 값 = 기본 알람음 */
export async function setAlarmSound(uri: string) {
  if (!isNativeApp()) return
  await WakeAlarm.setAlarmSound({ uri })
}

// ===== 계정에 저장하는 알람음 이름 (서버 wakeupSound) =====
// 알람음 주소(uri)는 휴대폰마다 달라서 서버에는 이름을 저장함
// 이 휴대폰에 없는 소리여도 이름은 지우지 않고 기억함 → 원래 휴대폰에서 로그인하면 그 소리가 다시 나옴
const SOUND_NAME_KEY = 'onbam.wakeSound'
let applyingSound: Promise<void> = Promise.resolve() // 지금 하고 있는 알람음 적용 작업

/** 목록의 알람음 → 서버에 저장할 이름 (기본 알람음은 빈 값, 서버 제한에 맞춰 255자까지) */
export function toAlarmSoundName(sound: { title: string; uri: string }) {
  return sound.uri === '' ? '' : (sound.title ?? '').slice(0, 255)
}

/** 기억해 둔 알람음 이름 (빈 값 = 기본 알람음, undefined = 아직 기억한 적 없음) */
export function getAlarmSoundName(): string | undefined {
  try {
    return localStorage.getItem(SOUND_NAME_KEY) ?? undefined
  } catch {
    return undefined
  }
}

/** 알람음 이름 기억하기 */
export function saveAlarmSoundName(name: string) {
  try {
    localStorage.setItem(SOUND_NAME_KEY, name)
  } catch {
    // 저장이 막혀 있으면 이름은 서버에 올라가지 않음 (이 기기의 알람음은 그대로 동작)
  }
}

/** 서버에서 받은 이름으로 이 휴대폰의 알람음을 맞춤. 같은 이름이 없으면 기본 알람음 */
export function applyAlarmSoundName(name: string) {
  saveAlarmSoundName(name)
  if (!isNativeApp()) return
  applyingSound = applyingSound.then(async () => {
    try {
      const sounds = await getAlarmSounds()
      const { uri } = await WakeAlarm.getAlarmSound()
      if (getAlarmSoundName() !== name) return // 그사이 다른 소리를 골랐으면 덮어쓰지 않음
      const now = sounds.find((sound) => sound.uri === uri)
      if (now && toAlarmSoundName(now) === name) return // 이미 맞는 소리
      const match = sounds.find((sound) => toAlarmSoundName(sound) === name)
      await WakeAlarm.setAlarmSound({ uri: match?.uri ?? '' })
    } catch (e) {
      console.warn('[wakeAlarm] 알람음 적용 실패', e)
    }
  })
}

/** 알람음 10초 미리 듣기 */
export async function previewAlarmSound(uri: string) {
  if (!isNativeApp()) return
  await WakeAlarm.previewAlarmSound({ uri }).catch(() => {})
}

export async function stopAlarmPreview() {
  if (!isNativeApp()) return
  await WakeAlarm.stopAlarmPreview().catch(() => {})
}

/** '밀어서 알람 끄기' */
export async function stopWakeAlarm() {
  if (!isNativeApp()) return
  await WakeAlarm.stop().catch(() => {})
}

/** '5분 후 다시 알림': 알람을 끄고 minutes 분 뒤 다시 울림. 앱은 뒤로 가서 잠금 화면으로 돌아감 */
export async function snoozeWakeAlarm(minutes = 5) {
  if (!isNativeApp()) return
  await WakeAlarm.snooze({ minutes }).catch(() => {})
}

export async function isWakeAlarmRinging() {
  if (!isNativeApp()) return false
  try {
    return (await WakeAlarm.isRinging()).ringing
  } catch {
    return false
  }
}

/** 테스트: 지금부터 minutes 분 뒤 실제 알람 한 번 (앱은 뒤로 감 → 화면을 끄고 기다리면 잠금 화면 위로 울림) */
export async function testWakeAlarmIn(minutes = 1) {
  if (!isNativeApp()) return
  await WakeAlarm.snooze({ minutes }).catch(() => {})
}

/** 알람이 울려서 앱이 열리면 호출 (앱이 이미 켜져 있었을 때). 돌려받은 함수로 해제 */
export function onWakeAlarmRinging(listener: () => void) {
  if (!isNativeApp()) return () => {}
  const handle = WakeAlarm.addListener('alarmRinging', listener)
  return () => {
    handle.then((h) => h.remove())
  }
}

/**
 * 알람·알림에 필요한 허용을 한 번에 요청 (가입 설문에서 한 번만 부름)
 * 1) 알림 허용 (안드로이드 13+ 시스템 허용 창) — 취침 알림과 기상 알람 모두 이것 하나로 충분
 * 2) 전체 화면 알림 (안드로이드 14+ 에서 꺼져 있을 때만) — 잠금 화면 위에 알람 화면을 띄우려면 필요해서 설정 화면을 엶
 * 정확한 알람은 USE_EXACT_ALARM 으로 설치 때 자동 허용이라 묻지 않음
 */
const ASKED_KEY = 'onbam.alarmPermissionAsked'
/** 허용 요청이 끝나면 window 에 보내는 이벤트 → 취침 알림이 이때 다시 예약됨 (features/routine/BedtimeNotification) */
export const PERMISSIONS_CHANGED = 'onbam:permissions-changed'

export async function requestAlarmPermissions() {
  if (!isNativeApp()) return
  try {
    if (localStorage.getItem(ASKED_KEY)) return // 가입 때 한 번만
    localStorage.setItem(ASKED_KEY, 'yes')
  } catch {
    // 저장이 막혀 있으면 그냥 물어봄
  }
  try {
    const { display } = await LocalNotifications.checkPermissions()
    if (display === 'prompt' || display === 'prompt-with-rationale') await LocalNotifications.requestPermissions()
    window.dispatchEvent(new Event(PERMISSIONS_CHANGED))
    const setup = await WakeAlarm.checkSetup()
    if (!setup.fullScreen) await WakeAlarm.openFullScreenSetting()
  } catch (e) {
    console.warn('[wakeAlarm] 권한 요청 실패', e)
  }
}
