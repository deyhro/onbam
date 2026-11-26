/**
 * [features/sleep/api.ts] 홈·수면모드·아침 체크인 서버 요청 함수 모음
 * - 백엔드 API (SleepController, docs/API_SPEC.md 6~8장):
 *   GET /api/users/{userId}/home, POST·PATCH·GET /api/sleep-records, POST·PATCH /api/rest-sessions,
 *   PUT /api/sleep-records/{sleepId}/morning-checkin
 * - 수면 기록은 하루에 여러 개 가능 (2026-11-26 변경, 서버가 409 로 막지 않음)
 *   → 앱이 '진행 중 기록'(아침 만족도 저장 전) 번호를 기억해 두고, 있으면 이어 쓰고 없을 때만 새로 만듦
 *   → 아침 만족도를 저장하면 그 기록은 끝남
 * - 서버가 꺼져 있거나 아직 API 가 없어도 화면은 기기 저장값으로 그대로 동작 (trySync)
 */
import { ApiError, apiRequest, trySync } from '../../api/client'
import { getSleepPlan, setSleepPlan } from '../../store/sleepPlan'
import { setSleepScore, toDateKey, useSleepScore } from '../../store/sleepScore'
import { getUserId } from '../auth/tokenStorage'
import { getWhiteNoise, toNoiseCode } from '../settings/whiteNoise'

// ===== 메인 홈 (백엔드에 있음) =====

/** GET /api/users/{userId}/home 응답 (백엔드 HomeResponseDto) */
export type HomeResponse = {
  userId: number
  nick: string
  satisfaction: number | null // 가장 최근 수면 만족도 (기록 없으면 null)
  satisfactionDate: string | null // 'YYYY-MM-DD'
  bedTime: string // 'HH:MM:SS'
  wakeupTime: string
}

/**
 * 홈 데이터를 받아 기기 저장값에 반영 (취침·기상 시간, 최근 만족도)
 * - 닉네임은 반영하지 않음: 닉네임 변경 API(PATCH /api/users/{userId})가 아직 없어서
 *   서버에는 가입 때 받은 소셜 이름이 남아 있을 수 있음 (기기에서 바꾼 닉네임이 덮어써지지 않도록)
 */
export async function loadHomeFromServer(current: ReturnType<typeof useSleepScore>) {
  const userId = getUserId()
  if (userId == null) return null
  const home = await trySync(() => apiRequest<HomeResponse>(`/api/users/${userId}/home`))
  if (!home) return null

  const plan = getSleepPlan()
  const bed = home.bedTime.slice(0, 5)
  const wake = home.wakeupTime.slice(0, 5)
  if (plan.bed !== bed || plan.wake !== wake) setSleepPlan({ bed, wake })

  if (home.satisfaction != null && home.satisfactionDate) {
    const changed = current.score !== home.satisfaction || current.date !== home.satisfactionDate
    const [y, m, d] = home.satisfactionDate.split('-').map(Number)
    if (changed) setSleepScore(home.satisfaction, new Date(y, m - 1, d))
  }
  return home
}

// ===== 하룻밤 기록 · 휴식모드 · 아침 체크인 (명세에만 있음) =====

/** sleep_records 한 건 (응답에 이 필드들이 온다고 가정 → 백엔드가 맞춰야 함) */
export type SleepRecord = {
  sleepId: number
  sleepDate: string // 'YYYY-MM-DD' (새벽에 자도 전날 밤 날짜)
  sleepStartedAt: string | null
  wokeAt: string | null
}

/** rest_sessions 한 건 */
export type RestSession = {
  restId: number
  sleepId: number
}

/** 지금 진행 중인 수면 기록·휴식 번호를 기기에 기억 (수면모드 끄기·기상·만족도 저장 때 사용) */
type SleepSession = { sleepId: number; sleepDate: string; restId?: number }
const SESSION_KEY = 'onbam.sleepSession'

/** 기억해 둔 수면 기록 번호 (오늘 밤 기준 날짜가 아닌 예전 기록이면 버림) */
function readSession(): SleepSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    const session = raw ? (JSON.parse(raw) as SleepSession) : null
    return session && session.sleepDate === sleepDateOf() ? session : null
  } catch {
    return null
  }
}

function saveSession(session: SleepSession | null) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
    // 저장이 막혀 있으면 이번 실행 동안만 진행
  }
}

/** 서버 LocalDateTime 형식 'YYYY-MM-DDTHH:MM:SS' (시간대 없이 기기 현지 시각) */
function toLocalDateTime(d: Date) {
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  return `${toDateKey(d)}T${hh}:${mm}:${ss}`
}

/** 수면 기준 날짜: 낮 12시 전이면 전날 밤 날짜 (테이블 명세 '새벽에 자도 전날 밤 날짜') */
export function sleepDateOf(now = new Date()) {
  const d = new Date(now)
  if (d.getHours() < 12) d.setDate(d.getDate() - 1)
  return toDateKey(d)
}

/** GET /api/sleep-records?from=&to= : 기간 안의 수면 기록 목록 */
export function getSleepRecords(from: string, to: string) {
  return apiRequest<SleepRecord[]>(`/api/sleep-records?from=${from}&to=${to}`)
}

/**
 * 새 수면 기록 만들기 (POST /api/sleep-records)
 * - 서버는 이제 같은 날짜여도 매번 새 기록을 만듦 (409 없음)
 *   → '진행 중 기록'이 없을 때만 부를 것 (startSleepMode, saveMorningCheckin 에서 확인 후 호출)
 * - 409 처리는 예전 서버(하루 1건)로 테스트할 때를 위해 남겨 둠: 409 면 그날 기록을 찾아 씀
 * - 보내는 값은 sleepDate 하나 (alarmResponse 는 11/20 DB에서 삭제되어 보내지 않음)
 */
async function findOrCreateSleepRecord(sleepDate: string): Promise<{ record: SleepRecord; created: boolean }> {
  try {
    const record = await apiRequest<SleepRecord>('/api/sleep-records', {
      method: 'POST',
      body: JSON.stringify({ sleepDate }),
    })
    return { record, created: true }
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 409)) throw error
    const [record] = await getSleepRecords(sleepDate, sleepDate)
    if (!record) throw error
    return { record, created: false }
  }
}

// 지금 실행 중인 수면모드 시작 요청 (같은 순간에 두 번 불려도 기록이 하나만 생기도록)
//   예) 개발 모드(StrictMode)에서는 화면 처음 실행이 두 번 일어남
//   → 예전에는 서버의 '하루 1건' 제약이 두 번째 기록을 막았지만, 이제는 앱이 직접 막아야 함
let startingSleepMode: Promise<SleepSession | null> | null = null

/**
 * 수면모드 시작
 * 1) 진행 중 기록(아침 만족도 저장 전)이 있으면 그 기록을 이어 씀
 *    없으면 새 수면 기록 만들기 (POST /api/sleep-records) + 잠든 시각 저장 (PATCH { sleepStartedAt })
 * 2) 휴식모드 기록 만들기 (POST /api/rest-sessions)
 *    noiseType: 고른 수면 사운드를 서버 코드(S001~S006)로 바꿔 보냄, 끄기는 null
 *    (startTrigger 는 11/20 DB에서 삭제되어 보내지 않음)
 * - 이미 실행 중이면 새로 요청하지 않고 실행 중인 결과를 그대로 돌려줌
 */
export function startSleepMode() {
  if (startingSleepMode) return startingSleepMode
  startingSleepMode = trySync(async () => {
    const current = readSession()
    if (current?.restId) return current // 이미 휴식 진행 중이면 새로 만들지 않음

    const now = new Date()
    const sleepDate = sleepDateOf(now)
    let sleepId: number
    if (current) {
      // 진행 중 기록이 있음 (수면모드를 껐다가 다시 켠 경우) → 같은 기록에 휴식만 추가
      sleepId = current.sleepId
    } else {
      // 진행 중 기록이 없음 → 새 기록을 만들고 잠든 시각 저장
      const { record, created } = await findOrCreateSleepRecord(sleepDate)
      if (created) {
        await apiRequest<SleepRecord>(`/api/sleep-records/${record.sleepId}`, {
          method: 'PATCH',
          body: JSON.stringify({ sleepStartedAt: toLocalDateTime(now) }),
        })
      }
      sleepId = record.sleepId
    }
    const rest = await apiRequest<RestSession>('/api/rest-sessions', {
      method: 'POST',
      body: JSON.stringify({ sleepId, noiseType: toNoiseCode(getWhiteNoise()) }),
    })
    const session = { sleepId, sleepDate, restId: rest.restId }
    saveSession(session)
    return session
  }).finally(() => {
    startingSleepMode = null // 끝나면(성공·실패 모두) 다음 요청을 받을 수 있게 비움
  })
  return startingSleepMode
}

/**
 * 휴식모드 끝내기: PATCH /api/rest-sessions/{restId} { endedAt }
 * - 수면모드 끄기·아침 기상 모두 같은 요청 (endReason 은 11/20 DB에서 삭제되어 보내지 않음)
 * - 수면모드 시작 요청이 아직 진행 중이면 끝날 때까지 기다린 뒤 끝냄
 *   (들어가자마자 끄면 휴식 번호가 아직 기기에 없어서, 끝내기 요청이 안 나가고 휴식이 '진행 중'으로 남던 문제)
 */
export async function endRestSession() {
  // 끝 시각 : 보통은 '끄기를 누른 순간'
  let endedAt = toLocalDateTime(new Date())
  if (startingSleepMode) {
    await startingSleepMode // 시작이 끝나야 휴식 번호(restId)가 기기에 저장됨
    // 시작을 기다린 경우에는 기다린 뒤 시각으로 저장
    //   (누른 순간을 쓰면 서버가 휴식을 만든 시각보다 빨라져서 휴식 시간이 마이너스가 됨)
    endedAt = toLocalDateTime(new Date())
  }
  const session = readSession()
  if (!session?.restId) return null
  saveSession({ sleepId: session.sleepId, sleepDate: session.sleepDate }) // 휴식만 끝, 수면 기록 번호는 아침까지 유지
  return trySync(() =>
    apiRequest<RestSession>(`/api/rest-sessions/${session.restId}`, {
      method: 'PATCH',
      body: JSON.stringify({ endedAt }),
    }),
  )
}

/** 기상 알람을 끔: 휴식모드 종료(MORNING) + 기상 확인 시각 저장 (PATCH /api/sleep-records/{sleepId} { wokeAt }) */
export async function markWokeUp() {
  await endRestSession()
  const session = readSession()
  if (!session) return null
  return trySync(() =>
    apiRequest<SleepRecord>(`/api/sleep-records/${session.sleepId}`, {
      method: 'PATCH',
      body: JSON.stringify({ wokeAt: toLocalDateTime(new Date()) }),
    }),
  )
}

/**
 * 수면 만족도 저장: PUT /api/sleep-records/{sleepId}/morning-checkin { satisfaction }
 * - 진행 중 기록이 있으면 그 기록에 저장
 * - 진행 중 기록이 없으면(수면모드를 안 켰던 날, 또는 낮 12시가 지나 기준 날짜가 바뀐 경우)
 *   새 수면 기록을 하나 만들어서 저장
 * - 저장 후 진행 중 기록 번호를 지움 (이 기록은 끝 → 다음 수면모드는 새 기록)
 */
export function saveMorningCheckin(satisfaction: number) {
  return trySync(async () => {
    const sleepId = readSession()?.sleepId ?? (await findOrCreateSleepRecord(sleepDateOf())).record.sleepId
    await apiRequest<unknown>(`/api/sleep-records/${sleepId}/morning-checkin`, {
      method: 'PUT',
      body: JSON.stringify({ satisfaction }),
    })
    saveSession(null)
    return sleepId
  })
}
