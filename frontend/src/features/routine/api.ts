/**
 * [features/routine/api.ts] 루틴 기능 API
 * - 사용자가 직접 추가한 취침/기상 루틴을 서버에 저장·삭제·불러오기, 완료 표시 저장
 * - 명세(PDF 5번)에만 있는 API → 백엔드 구현 필요 (DB 에도 루틴 테이블이 아직 없음)
 *   GET    /api/users/{userId}/routines?kind=bed&date=YYYY-MM-DD   → RoutineResponse[]
 *   POST   /api/users/{userId}/routines                           { kind, label } → RoutineResponse
 *   DELETE /api/users/{userId}/routines/{routineId}
 *   PUT    /api/users/{userId}/routines/{routineId}/completions/{date}  { done }
 * - 서버에 저장하는 것은 '직접 추가한 루틴'뿐. 추천 루틴은 앱에 고정되어 있어 서버 번호가 없음
 *   (추천 루틴의 완료 표시, 고른 루틴·순서는 명세에 없어 기기에만 저장)
 * - 서버가 꺼져 있거나 API 가 없어도 루틴 화면은 기기 저장값으로 그대로 동작 (trySync)
 */
import { apiRequest, trySync } from '../../api/client'
import type { Routine, RoutineKind } from '../../constants/routines'
import { getRoutine, setDone } from '../../store/routine'
import { getRoutineSelection, getRoutineSelectionKey, saveRoutineSelection } from '../../store/routineSelection'
import { toDateKey } from '../../store/sleepScore'
import { getUserId } from '../auth/tokenStorage'

/** 서버의 루틴 한 건 (백엔드가 이 모양으로 응답해야 함) */
export type RoutineResponse = {
  routineId: number
  kind: RoutineKind // 'bed' 취침 / 'wake' 기상
  label: string // 루틴 문구 (최대 20자, CUSTOM_ROUTINE_MAX)
  done: boolean // 조회한 날짜(date)에 완료했는지
}

function routinesPath() {
  const userId = getUserId()
  if (userId == null) throw new Error('로그인 정보가 없어요')
  return `/api/users/${userId}/routines`
}

/** 서버에서 받은 루틴을 기기용 루틴으로 (id 는 기존 직접 추가 루틴과 같은 규칙) */
function toRoutine(kind: RoutineKind, item: RoutineResponse): Routine {
  return { id: `${kind}-custom-server-${item.routineId}`, label: item.label, serverId: item.routineId }
}

/** 서버 번호를 받은 루틴을 기기 저장값에도 기록 (같은 루틴을 두 번 올리지 않도록) */
function rememberServerId(kind: RoutineKind, localId: string, serverId: number) {
  const selection = getRoutineSelection(kind)
  const custom = selection.custom.map((item) => (item.id === localId ? { ...item, serverId } : item))
  saveRoutineSelection(getRoutineSelectionKey(kind), kind, { ...selection, custom })
}

/** 직접 추가 루틴 서버 저장: POST /routines */
async function createRoutine(kind: RoutineKind, item: Routine) {
  const saved = await apiRequest<RoutineResponse>(routinesPath(), {
    method: 'POST',
    body: JSON.stringify({ kind, label: item.label }),
  })
  rememberServerId(kind, item.id, saved.routineId)
}

/**
 * 루틴 편집을 '저장'했을 때 서버와 맞춤
 * - 새로 추가한 루틴(서버 번호 없음) → POST
 * - 지운 루틴(서버 번호 있음) → DELETE
 */
export function syncCustomRoutines(kind: RoutineKind, before: Routine[], after: Routine[]) {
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
  })
}

/**
 * 루틴 화면에 들어올 때 서버 루틴을 불러와 기기 저장값과 합침 (GET /routines?kind&date)
 * - 서버에만 있는 루틴(다른 폰에서 추가) → 기기 목록에 추가 (고른 루틴 목록에는 넣지 않음: 선택은 서버에 없음)
 * - 서버 번호가 있는데 서버에서 사라진 루틴 → 기기에서도 지움
 * - 아직 서버에 못 올린 루틴(오프라인 때 추가) → 이때 올림
 * - 서버가 오늘 완료로 알려준 루틴 → 기기에도 완료 표시
 */
export function loadRoutinesFromServer(kind: RoutineKind) {
  return trySync(async () => {
    const date = toDateKey(new Date())
    const items = await apiRequest<RoutineResponse[]>(`${routinesPath()}?kind=${kind}&date=${date}`)
    const selection = getRoutineSelection(kind)
    const serverIds = new Set(items.map((item) => item.routineId))
    const localByServerId = new Map(selection.custom.filter((item) => item.serverId != null).map((item) => [item.serverId!, item]))

    const kept = selection.custom.filter((item) => item.serverId == null || serverIds.has(item.serverId))
    const added = items.filter((item) => !localByServerId.has(item.routineId)).map((item) => toRoutine(kind, item))
    const custom = [...kept, ...added]
    const removedIds = new Set(selection.custom.filter((item) => !kept.includes(item)).map((item) => item.id))
    const selectedIds = selection.selectedIds.filter((id) => !removedIds.has(id))
    saveRoutineSelection(getRoutineSelectionKey(kind), kind, { ...selection, custom, selectedIds })

    // 서버의 오늘 완료 표시를 기기에 반영
    for (const item of items) {
      const local = custom.find((entry) => entry.serverId === item.routineId)
      if (local && item.done !== getRoutine(kind).done.ids.includes(local.id)) setDone(kind, local.id, item.done)
    }

    // 오프라인일 때 추가해서 아직 서버 번호가 없는 루틴 올리기
    for (const item of custom) {
      if (item.serverId == null) await createRoutine(kind, item)
    }
    return items
  })
}

/** 완료 표시·취소 저장: PUT /routines/{routineId}/completions/{date} { done } (서버 번호가 있는 직접 추가 루틴만) */
export function syncRoutineDone(item: Routine | undefined, done: boolean) {
  if (item?.serverId == null) return Promise.resolve(null)
  const date = toDateKey(new Date())
  return trySync(() =>
    apiRequest<void>(`${routinesPath()}/${item.serverId}/completions/${date}`, {
      method: 'PUT',
      body: JSON.stringify({ done }),
    }),
  )
}
