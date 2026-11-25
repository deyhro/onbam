/**
 * [features/routine/api.ts] 루틴 기능 API
 * - 백엔드 RoutineController (주소 앞부분 /api/users/{userId}/routines)
 *   GET    ?kind=bed&date=YYYY-MM-DD                → RoutineResponse[] (추천 + 직접 추가 루틴, 고른 순서, 완료 여부)
 *   POST   { kind, label }                          → RoutineResponse (직접 추가, 서버가 고른 목록 맨 뒤에 넣음)
 *   DELETE /{routineId}                             (직접 추가한 루틴만)
 *   PUT    /selection?kind=bed { routineIds }       → RoutineResponse[] (고른 루틴·순서를 통째로 저장, 최소 1개)
 *   PUT    /{routineId}/completions/{date} { done } (완료 표시·취소)
 * - 서버 번호(serverId): 추천 루틴 1~20 은 constants/routines.ts 에 고정, 직접 추가 루틴은 POST 응답으로 받음
 * - 기기와 서버가 다르면 서버 값이 우선 (서버에 고른 루틴이 없을 때만 기기 선택을 서버로 올림)
 * - 서버가 꺼져 있어도 루틴 화면은 기기 저장값으로 그대로 동작 (trySync)
 * - 날짜(date): 달력 날짜가 아니라 '루틴 하루' (store/routine 의 getRoutineDateKey, 그날 요일의 기상 시간 1시간 전에 바뀜)
 *   예) 기상 07:00 이면 11/26 새벽 03:00 에 한 취침 루틴도 2026-11-25 로 저장
 */
import { apiRequest, trySync } from '../../api/client'
import { RECOMMENDED_ROUTINES, type Routine, type RoutineKind } from '../../constants/routines'
import { getRoutine, getRoutineDateKey, setDone } from '../../store/routine'
import {
  getRoutineSelection,
  getRoutineSelectionKey,
  saveRoutineSelection,
  type RoutineSelection,
} from '../../store/routineSelection'
import { getUserId } from '../auth/tokenStorage'

// TODO(백엔드 요청): 직접 추가 루틴의 이모지 저장
// - 지금 DB routine_list 에 이모지 칸이 없어서, 이모지는 이 기기(localStorage)에만 저장됨
//   → 다른 폰에서 로그인하거나 앱을 다시 설치하면 이모지가 사라지고 빈칸으로 보임
// - 요청: routine_list 에 이모지 칸 추가 (예: routine_emoji VARCHAR(16) NULL, 추천 루틴은 NULL)
//   · POST /routines body 에 "emoji" 추가 (없거나 빈 값이면 NULL)
//   · RoutineResponseDto 에 "emoji" 추가 (GET / POST / PUT selection 응답)
//   · 이모지는 1개만 (프론트에서 이미 1개로 제한, 국기·피부색 조합 이모지는 글자 수가 길어서 16 정도 여유)
// - 서버가 추가되면 프론트는 createRoutine 의 body 와 toRoutine 에 emoji 만 넣으면 됨

/** 서버의 루틴 한 건 (백엔드 RoutineResponseDto) */
export type RoutineResponse = {
  routineId: number
  kind: RoutineKind // 'bed' 취침 / 'wake' 기상
  label: string // 루틴 문구 (직접 추가는 최대 20자, CUSTOM_ROUTINE_MAX)
  custom: boolean // 직접 추가한 루틴이면 true (false 면 추천 루틴)
  selected: boolean // 고른 루틴이면 true
  order: number | null // 고른 순서 (1부터), 안 골랐으면 null
  done: boolean // 조회한 날짜(date)에 완료했는지
}

function routinesPath() {
  const userId = getUserId()
  if (userId == null) throw new Error('로그인 정보가 없어요')
  return `/api/users/${userId}/routines`
}

/** 서버에서 받은 직접 추가 루틴을 기기용 루틴으로 (id 는 기존 직접 추가 루틴과 같은 규칙) */
function toRoutine(kind: RoutineKind, item: RoutineResponse): Routine {
  return { id: `${kind}-custom-server-${item.routineId}`, label: item.label, serverId: item.routineId }
}

/** 서버 번호로 기기 루틴(추천 + 직접 추가) 찾기 */
function findByServerId(kind: RoutineKind, custom: Routine[], serverId: number) {
  return [...RECOMMENDED_ROUTINES[kind], ...custom].find((item) => item.serverId === serverId)
}

/** 서버 번호를 받은 루틴을 기기 저장값에도 기록 (같은 루틴을 두 번 올리지 않도록) */
function rememberServerId(kind: RoutineKind, localId: string, serverId: number) {
  const selection = getRoutineSelection(kind)
  const custom = selection.custom.map((item) => (item.id === localId ? { ...item, serverId } : item))
  saveRoutineSelection(getRoutineSelectionKey(kind), kind, { ...selection, custom })
}

/** 지금 서버에 올리는 중인 직접 추가 루틴 (기기 id → 요청). 같은 루틴을 동시에 두 번 POST 하지 않도록 */
const creating = new Map<string, Promise<void>>()

/** 직접 추가 루틴 서버 저장: POST /routines */
function createRoutine(kind: RoutineKind, item: Routine) {
  // 이미 올리는 중이면 그 요청을 같이 기다림 (예: 화면 진입 때 올리는 중에 '시작하기'를 누른 경우)
  const pending = creating.get(item.id)
  if (pending) return pending
  const request = (async () => {
    // 다른 곳에서 먼저 올려서 서버 번호를 받았으면 다시 올리지 않음
    if (getRoutineSelection(kind).custom.some((entry) => entry.id === item.id && entry.serverId != null)) return
    const saved = await apiRequest<RoutineResponse>(routinesPath(), {
      method: 'POST',
      body: JSON.stringify({ kind, label: item.label }),
    })
    rememberServerId(kind, item.id, saved.routineId)
  })().finally(() => creating.delete(item.id))
  creating.set(item.id, request)
  return request
}

/** 기기의 고른 루틴(글자 id, 순서대로) → 서버 번호 목록 (아직 서버 번호가 없는 루틴은 뺌) */
function selectedServerIds(kind: RoutineKind, selection: RoutineSelection) {
  const serverIdOf = new Map([...RECOMMENDED_ROUTINES[kind], ...selection.custom].map((item) => [item.id, item.serverId]))
  return selection.selectedIds.flatMap((id) => {
    const serverId = serverIdOf.get(id)
    return serverId == null ? [] : [serverId]
  })
}

/** 기기의 고른 루틴·순서를 서버에 저장: PUT /selection (보낼 루틴이 없으면 보내지 않음 → 서버는 최소 1개) */
async function putSelection(kind: RoutineKind) {
  const routineIds = selectedServerIds(kind, getRoutineSelection(kind))
  if (!routineIds.length) return
  await apiRequest<RoutineResponse[]>(`${routinesPath()}/selection?kind=${kind}`, {
    method: 'PUT',
    body: JSON.stringify({ routineIds }),
  })
}

/**
 * 루틴 편집을 '저장'했을 때 서버와 맞춤
 * - 지운 직접 추가 루틴(서버 번호 있음) → DELETE
 * - 새로 추가한 루틴(서버 번호 없음) → POST
 * - 마지막에 고른 루틴·순서 → PUT /selection
 */
export function syncRoutineSelection(kind: RoutineKind, before: Routine[], after: Routine[]) {
  return trySync(async () => {
    const afterIds = new Set(after.map((item) => item.id))
    for (const item of before) {
      if (item.serverId != null && !afterIds.has(item.id)) {
        await apiRequest<void>(`${routinesPath()}/${item.serverId}`, { method: 'DELETE' })
      }
    }
    for (const item of after) {
      if (item.serverId == null) await createRoutine(kind, item)
    }
    await putSelection(kind)
  })
}

/**
 * 루틴 화면에 들어올 때 서버 루틴을 불러와 기기 저장값과 합침 (GET /routines?kind&date)
 * - 직접 추가 루틴(custom=true)만 기기 목록과 합침 (추천 루틴은 앱에 고정되어 있음)
 *   · 서버에만 있는 루틴(다른 폰에서 추가) → 기기 목록에 추가
 *   · 서버 번호가 있는데 서버에서 사라진 루틴 → 기기에서도 지움
 * - 서버에 고른 루틴이 있으면 서버 순서를 기기에 반영 (다른 폰에서 바꾼 선택도 보이도록)
 * - 서버가 알려준 오늘 완료 표시를 기기에 반영 (추천 루틴 포함)
 * - 아직 서버에 못 올린 루틴(오프라인 때 추가)은 이때 올림
 * - 서버에 고른 루틴이 없으면(기존 사용자) 기기에서 고른 루틴을 서버로 올림
 */
export function loadRoutinesFromServer(kind: RoutineKind) {
  return trySync(async () => {
    const date = getRoutineDateKey() // 루틴 하루 (기상 1시간 전에 바뀜)
    const items = await apiRequest<RoutineResponse[]>(`${routinesPath()}?kind=${kind}&date=${date}`)
    const serverCustom = items.filter((item) => item.custom)
    const selection = getRoutineSelection(kind)
    const serverIds = new Set(serverCustom.map((item) => item.routineId))
    const localByServerId = new Map(selection.custom.filter((item) => item.serverId != null).map((item) => [item.serverId!, item]))

    // 직접 추가 루틴 합치기
    const kept = selection.custom.filter((item) => item.serverId == null || serverIds.has(item.serverId))
    const added = serverCustom.filter((item) => !localByServerId.has(item.routineId)).map((item) => toRoutine(kind, item))
    const custom = [...kept, ...added]
    const removedIds = new Set(selection.custom.filter((item) => !kept.includes(item)).map((item) => item.id))
    let selectedIds = selection.selectedIds.filter((id) => !removedIds.has(id))

    // 서버에 고른 루틴이 있으면 서버 순서가 우선
    // (아직 서버에 못 올린 직접 추가 루틴 중 고른 것은 그 뒤에 이어 붙임)
    const serverSelectedIds = items
      .filter((item) => item.selected)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      .flatMap((item) => findByServerId(kind, custom, item.routineId)?.id ?? [])
    if (serverSelectedIds.length) {
      const pending = selectedIds.filter((id) => custom.some((item) => item.id === id && item.serverId == null))
      selectedIds = [...serverSelectedIds, ...pending]
    }
    saveRoutineSelection(getRoutineSelectionKey(kind), kind, {
      ...selection,
      custom,
      selectedIds,
      ...(serverSelectedIds.length ? { manualOrder: true as const } : {}),
    })

    // 서버의 오늘 완료 표시를 기기에 반영 (추천 루틴 포함)
    for (const item of items) {
      const local = findByServerId(kind, custom, item.routineId)
      if (local && item.done !== getRoutine(kind).done.ids.includes(local.id)) setDone(kind, local.id, item.done)
    }

    // 오프라인일 때 추가해서 아직 서버 번호가 없는 루틴 올리기
    const pendingCustom = custom.filter((item) => item.serverId == null)
    for (const item of pendingCustom) await createRoutine(kind, item)

    // 서버에 고른 루틴이 없었거나(기존 사용자) 새로 올린 루틴이 있으면 기기의 고른 순서를 서버에 저장
    if (!serverSelectedIds.length || pendingCustom.length) await putSelection(kind)
    return items
  })
}

/** 완료 표시·취소 저장: PUT /routines/{routineId}/completions/{date} { done } (서버 번호가 있는 루틴만) */
export function syncRoutineDone(item: Routine | undefined, done: boolean) {
  if (item?.serverId == null) return Promise.resolve(null)
  const date = getRoutineDateKey() // 루틴 하루 (기기의 완료 표시가 지워지는 날짜와 같게)
  return trySync(() =>
    apiRequest<void>(`${routinesPath()}/${item.serverId}/completions/${date}`, {
      method: 'PUT',
      body: JSON.stringify({ done }),
    }),
  )
}
