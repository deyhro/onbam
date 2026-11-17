/**
 * [native/notifications.ts] 휴대폰 상태바 알림
 * - 정기 취침 알림은 WakeAlarm 네이티브 수신기에서 예외를 검사한 뒤 표시
 * - 테스트 알림과 기존 예약 마이그레이션은 @capacitor/local-notifications 사용
 * - 지금은 '취침 알림' 하나: 매일 취침 30분 전, 누르면 취침 전 루틴 화면으로 이동
 * - 알림 제목은 앱 이름 'ONBAM' (토리 이름은 앱 안 화면에서만 사용)
 * - 웹(브라우저)에서는 아무 것도 하지 않음 (상태바 알림은 휴대폰 앱에서만)
 * - 안드로이드 권한
 *   · 알림 허용 (안드로이드 13 이상): 가입 설문에서 한 번만 물어봄 (native/wakeAlarm 의 requestAlarmPermissions)
 *     여기서는 허용됐는지만 확인하고, 안 됐으면 예약하지 않음 (다시 묻지 않음)
 *   · 정확한 알람 ('알람 및 리마인더'): 허용돼 있으면 정확한 시각에, 아니면 시스템이 몇 분 늦게 띄울 수 있음
 *     (매번 설정 화면을 띄우지 않도록 허용 요청은 하지 않음)
 * - 권한 선언은 플러그인이 AndroidManifest 에 자동으로 합쳐 줌 (POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM 등)
 */
import { LocalNotifications } from '@capacitor/local-notifications'
import { ROUTES } from '../constants/routes'
import { isNativeApp } from './backButton'
import { onNativeBedReminderTap, scheduleNativeBedReminder } from './wakeAlarm'
import type { AlarmException } from '../store/sleepPlan'

export const BED_REMINDER_ID = 1001
const BED_REMINDER_TEST_ID = 1002
const BED_TITLE = 'ONBAM' // 앱 밖(상태바)에서는 어떤 앱인지 보이도록 앱 이름. 토리 이름은 앱 안에서만
const BED_BODY = '곧 잘 시간이에요 🌙 취침 전 루틴으로 포근하게 준비해 볼까요?'
/** 알림이 허용돼 있는지만 확인 (허용 창은 가입 때 한 번만 띄움) */
async function isAllowed() {
  return (await LocalNotifications.checkPermissions()).display === 'granted'
}

/**
 * 취침 알림 예약 (매일 취침 30분 전). enabled=false 면 예약 취소만.
 * 취침 시간을 바꾸거나 '취침 알림'을 켜고 끌 때마다 다시 부르면 됨 (같은 번호라 하나만 유지)
 */
let bedReminderCommands = Promise.resolve()

export function scheduleBedReminder(bed: string, enabled: boolean, bedDays: string[] | undefined, exception: AlarmException | undefined, wake: string, wakeDays?: string[]) {
  const next = bedReminderCommands.then(() => updateBedReminder(bed, enabled, bedDays, exception, wake, wakeDays))
  bedReminderCommands = next.catch(() => {})
  return next
}

async function updateBedReminder(bed: string, enabled: boolean, bedDays: string[] | undefined, exception: AlarmException | undefined, wake: string, wakeDays?: string[]) {
  if (!isNativeApp()) return
  try {
    await LocalNotifications.cancel({ notifications: [BED_REMINDER_ID, ...Array.from({ length: 7 }, (_, day) => 1010 + day)].map(id => ({ id })) })
    await scheduleNativeBedReminder(bed, enabled && await isAllowed(), bedDays, exception, wake, wakeDays)
  } catch (e) {
    console.warn('[notifications] 취침 알림 예약 실패', e)
  }
}

/**
 * 테스트: 지금부터 minutes 분 뒤 취침 알림을 한 번 보냄 (매일 알림과 같은 내용, 누르면 취침 전 루틴)
 * 알림이 허용돼 있지 않으면 false
 */
export async function testBedReminderIn(minutes = 1) {
  if (!isNativeApp()) return false
  try {
    if (!(await isAllowed())) return false
    await LocalNotifications.schedule({
      notifications: [
        {
          id: BED_REMINDER_TEST_ID,
          title: BED_TITLE,
          body: BED_BODY,
          schedule: { at: new Date(Date.now() + minutes * 60_000), allowWhileIdle: true },
          extra: { route: ROUTES.ROUTINE_BED },
        },
      ],
    })
    return true
  } catch (e) {
    console.warn('[notifications] 테스트 알림 예약 실패', e)
    return false
  }
}

/**
 * 알림을 눌렀을 때 그 알림의 화면으로 이동 (앱 최상위에서 한 번 등록). 돌려받은 함수로 해제
 */
export function onNotificationTap(go: (route: string) => void) {
  if (!isNativeApp()) return () => {}
  const offNative = onNativeBedReminderTap(() => go(ROUTES.ROUTINE_BED))
  const handle = LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
    const route = (notification.extra as { route?: unknown } | undefined)?.route
    if (typeof route === 'string') go(route)
  })
  return () => {
    offNative()
    handle.then((h) => h.remove())
  }
}
