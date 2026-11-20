/**
 * [features/sleep/api.ts] 홈·수면모드·아침 체크인 서버 요청 함수 모음
 * - 백엔드에 이미 있는 API: GET /api/users/{userId}/home (SleepController)
 * - 명세(PDF)에만 있는 API (백엔드 구현 필요, 요청 본문은 테이블 명세서 컬럼을 camelCase 로 맞춤):
 *   POST·PATCH·GET /api/sleep-records, POST·PATCH /api/rest-sessions,
 *   PUT /api/sleep-records/{sleepId}/morning-checkin
 * - 서버가 꺼져 있거나 아직 API 가 없어도 화면은 기기 저장값으로 그대로 동작 (trySync)
 */
import { ApiError, apiRequest, trySync } from '../../api/client'
import { getSleepPlan, setSleepPlan } from '../../store/sleepPlan'
import { setSleepScore, toDateKey, useSleepScore } from '../../store/sleepScore'
import { getUserId } from '../auth/tokenStorage'
import { getWhiteNoise } from '../settings/whiteNoise'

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
  alarmResponse: 'ACCEPTED' | 'DECLINED' | 'IGNORED'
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
 * 그날 밤 수면 기록을 찾고, 없으면 새로 만듦 (회원·날짜당 1건 → 이미 있으면 409)
 * - alarmResponse: 취침 알림 반응(NN). 앱에서 직접 수면모드를 켠 경우에 맞는 값이 명세에 없어 'ACCEPTED' 로 보냄
 *   → 백엔드/DB 담당과 값 확정 필요
 */
async function findOrCreateSleepRecord(sleepDate: string): Promise<{ record: SleepRecord; created: boolean }> {
  try {
    const record = await apiRequest<SleepRecord>('/api/sleep-records', {
      method: 'POST',
      body: JSON.stringify({ sleepDate, alarmResponse: 'ACCEPTED' }),
    })
    return { record, created: true }
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 409)) throw error
    const [record] = await getSleepRecords(sleepDate, sleepDate)
    if (!record) throw error
    return { record, created: false }
  }
}

/**
 * 수면모드 시작
 * 1) 그날 밤 수면 기록 찾기/만들기 (POST /api/sleep-records)
 * 2) 처음 만든 기록이면 잠든 시각 저장 (PATCH /api/sleep-records/{sleepId} { sleepStartedAt })
 * 3) 휴식모드 기록 만들기 (POST /api/rest-sessions)
 *    noiseType: 설정의 수면 사운드 이름을 그대로 보냄 → DB 값(RAIN/WAVE/WIND/FIRE)과 달라서 백엔드와 맞춰야 함
 */
export function startSleepMode() {
  return trySync(async () => {
    const current = readSession()
    if (current?.restId) return current // 이미 진행 중이면 새로 만들지 않음 (화면이 두 번 그려져도 1건)

    const now = new Date()
    const sleepDate = sleepDateOf(now)
    const { record, created } = await findOrCreateSleepRecord(sleepDate)
    if (created) {
      await apiRequest<SleepRecord>(`/api/sleep-records/${record.sleepId}`, {
        method: 'PATCH',
        body: JSON.stringify({ sleepStartedAt: toLocalDateTime(now) }),
      })
    }
    const rest = await apiRequest<RestSession>('/api/rest-sessions', {
      method: 'POST',
      body: JSON.stringify({ sleepId: record.sleepId, startTrigger: 'USER', noiseType: getWhiteNoise() }),
    })
    const session = { sleepId: record.sleepId, sleepDate, restId: rest.restId }
    saveSession(session)
    return session
  })
}

/** 휴식모드 끝내기: PATCH /api/rest-sessions/{restId} { endedAt, endReason } (USER_OFF 끄기 / MORNING 아침) */
export function endRestSession(endReason: 'USER_OFF' | 'MORNING') {
  const session = readSession()
  if (!session?.restId) return Promise.resolve(null)
  saveSession({ sleepId: session.sleepId, sleepDate: session.sleepDate }) // 휴식만 끝, 수면 기록 번호는 아침까지 유지
  return trySync(() =>
    apiRequest<RestSession>(`/api/rest-sessions/${session.restId}`, {
      method: 'PATCH',
      body: JSON.stringify({ endedAt: toLocalDateTime(new Date()), endReason }),
    }),
  )
}

/** 기상 알람을 끔: 휴식모드 종료(MORNING) + 기상 확인 시각 저장 (PATCH /api/sleep-records/{sleepId} { wokeAt }) */
export async function markWokeUp() {
  await endRestSession('MORNING')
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
 * - 수면모드를 안 켰던 날이면 어젯밤 수면 기록을 찾거나 만들어서 저장
 * - 저장 후 진행 중 기록 번호를 지움 (하룻밤 끝)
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
