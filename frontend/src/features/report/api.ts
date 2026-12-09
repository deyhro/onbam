/**
 * [features/report/api.ts] 리포트 기능 API
 * - 리포트 화면(EmotionReportPage)의 달력과 일일 기록 패널에 쓸 값을 서버에서 받아옴
 * - 명세(PDF 6번) 기준. 백엔드 구현 필요 (응답 모양은 아래 타입대로 맞춰야 함)
 *   GET /api/users/{userId}/reports/monthly?month=YYYY-MM   → MonthlyReportResponse
 *   GET /api/users/{userId}/reports/daily?date=YYYY-MM-DD   → DailyReportResponse
 * - 감정 값은 화면에서 쓰는 영어 이름으로 보냄 (DB emotion_analyses.emotion_label 한글 → 영어)
 *   기쁨=happy, 분노=anger, 슬픔=sad, 상처=disgust, 불안=fear, 당황=surprise, 감정 없음=null
 * - 날짜별 리포트는 대화를 여러 개(conversations) 받음 → 일일 리포트 '대화 기록'
 *   (백엔드 report/dto/DailyReportResponseDto · DailyConversationDto 와 같은 모양)
 * - 월별 change(악화/유지/완화)를 서버가 안 주면 화면이 대화 값으로 계산 (features/report/emotionRecovery)
 * - 서버가 꺼져 있거나 API 가 없으면 null 을 돌려주고, 화면은 지금처럼 기기 저장값(개발 모드는 예시)으로 그림 (trySync)
 */
import { apiRequest, trySync } from '../../api/client'
import type { BamtoriId } from '../../constants/bamtori'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import type { EmotionId } from '../../constants/emotions'
import { EMOTION_BY_ID } from '../../constants/emotions'
import { RECOMMENDED_ROUTINES, type RoutineKind } from '../../constants/routines'
import { getRoutineSelection } from '../../store/routineSelection'
import { getUserId } from '../auth/tokenStorage'
import type { ConversationDetails, EmotionChange, EmotionScores, ReportRecord, Sentiment } from './reportDay'
import type { YearMonth } from './reportMonth'
import type { ReportRoutineItem } from './reportRoutines'

/** 월별 리포트의 하루 (기록이 있는 날만 보내면 됨) */
export type MonthlyReportDay = {
  date: string // 'YYYY-MM-DD'
  emotion: EmotionId | null // 그날 대화가 끝난 뒤 가장 강한 감정
  sentiment: Sentiment | null // (예전 값) 긍정 / 부정
  change?: EmotionChange | null // 그날 마지막 대화 기준 악화 'worse' / 유지 'same' / 완화 'better' (달력 점 색)
  score: number | null // 수면 만족도 0~100
}

/** 월별 리포트 응답 (백엔드가 이 모양으로 응답해야 함) */
export type MonthlyReportResponse = {
  month: string // 'YYYY-MM'
  days: MonthlyReportDay[]
}

/**
 * 날짜별 리포트의 대화 한 번 (백엔드 DailyConversationDto 와 같은 모양)
 * - startedAt 은 백엔드가 보냄 (11/30 추가, 'YYYY-MM-DDTHH:MM:SS' 날짜 + 24시 기준)
 * - startLevel · endLevel 은 백엔드 DTO 에 추가 필요 (없으면 화면이 감정 점수로 계산)
 * - startStabilityScore · endStabilityScore 는 DB 에 있지만 DailyConversationDto 에 추가 필요 (12/3, 없으면 '감정 완화' 차트에 기록 없음)
 */
export type DailyConversationResponse = {
  bamtori: BamtoriId | null // 대화한 밤토리 (DANBAM, TANBAM, KKULBAM, BYEOLBAM)
  start: EmotionId | null // 대화를 시작할 때의 감정
  end: EmotionId | null // 대화를 마칠 때의 감정
  startScores: EmotionScores | null // 첫 감정 분석 점수 6개 (0~100)
  endScores: EmotionScores | null // 마지막 감정 분석 점수 6개 (0~100)
  emotionTurns?: ConversationDetails['emotionTurns']
  recoveryAmount?: number | null // chat_sessions.recovery_score (지금 화면에서는 안 씀)
  summary: string | null // 대화 요약
  keywords: string[] // 대화 키워드
  startedAt?: string | null // 대화 시작 시각 ('HH:MM' 또는 'YYYY-MM-DDTHH:MM:SS')
  startLevel?: number | null // 대화 시작에 가장 크게 느낀 감정의 값 0~100 (emotion_analyses.score × 100)
  endLevel?: number | null // 대화 끝에 가장 크게 느낀 감정의 값 0~100
  startStabilityScore?: number | null // 대화 시작 감정 완화 점수 0~100 (chat_sessions.start_stability_score, 높을수록 완화)
  endStabilityScore?: number | null // 대화 끝 감정 완화 점수 0~100 (chat_sessions.end_stability_score)
}

/** 날짜별 리포트 응답 (백엔드 DailyReportResponseDto 와 같은 모양) */
export type DailyReportResponse = {
  date: string // 'YYYY-MM-DD'
  score: number | null
  conversations: DailyConversationResponse[] // 그날 끝난 대화들 (시작 시각 순서), 없으면 []
  routines?: Partial<Record<RoutineKind, DailyRoutineResponse[]>>
}

export type DailyRoutineResponse = {
  routineId: number | null
  label: string
  emoji: string | null
  order: number
  done: boolean
}

function toReportRoutines(kind: RoutineKind, items: DailyRoutineResponse[]): ReportRoutineItem[] {
  const byServerId = new Map(
    [...RECOMMENDED_ROUTINES[kind], ...getRoutineSelection(kind).custom]
      .filter((routine) => routine.serverId != null)
      .map((routine) => [routine.serverId!, routine]),
  )
  return [...items].sort((a, b) => a.order - b.order).map((item) => {
    const local = item.routineId == null ? undefined : byServerId.get(item.routineId)
    return {
      id: local?.id ?? (item.routineId == null
        ? `${kind}-archived-${encodeURIComponent(item.label)}-${item.order}`
        : `${kind}-custom-server-${item.routineId}`),
      label: item.label,
      emoji: item.emoji ?? RECOMMENDED_ROUTINES[kind].find((routine) => routine.serverId === item.routineId)?.emoji ?? '',
      done: item.done,
    }
  })
}

function reportsPath() {
  const userId = getUserId()
  if (userId == null) throw new Error('로그인 정보가 없어요.')
  return `/api/users/${userId}/reports`
}

/** 서버가 모르는 감정 이름을 보내도 화면이 깨지지 않도록 확인 */
const toEmotion = (value: unknown): EmotionId | null =>
  typeof value === 'string' && value in EMOTION_BY_ID ? (value as EmotionId) : null

const toSentiment = (value: unknown): Sentiment | undefined =>
  value === 'positive' || value === 'negative' ? value : undefined

const toChange = (value: unknown): EmotionChange | undefined =>
  value === 'worse' || value === 'same' || value === 'better' ? value : undefined

const toBamtori = (value: unknown): BamtoriId | undefined =>
  typeof value === 'string' && value in BAMTORI_BY_ID ? (value as BamtoriId) : undefined

const toLevel = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : undefined)

/** 'YYYY-MM-DDTHH:MM:SS' · 'HH:MM' → 'HH:MM' */
const toClock = (value: unknown) => {
  if (typeof value !== 'string') return undefined
  const match = value.match(/(\d{2}):(\d{2})/)
  return match ? `${match[1]}:${match[2]}` : undefined
}

/** 'YYYY-MM-DDTHH:MM:SS' → 'YYYY-MM-DD' (시각만 온 'HH:MM' 이면 undefined → 화면이 리포트 날짜를 씀) */
const toDate = (value: unknown) => {
  if (typeof value !== 'string') return undefined
  const match = value.match(/^(\d{4}-\d{2}-\d{2})T/)
  return match ? match[1] : undefined
}

/** 대화 한 번을 화면용 값으로 (null 인 항목은 빼서 화면이 '없음'으로 그리게 함) */
function toConversation(conversation: DailyConversationResponse): ConversationDetails {
  return {
    startedAt: toClock(conversation.startedAt), // 시각 'HH:MM'
    startedDate: toDate(conversation.startedAt), // 실제 대화 날짜 'YYYY-MM-DD'
    bamtori: toBamtori(conversation.bamtori),
    start: toEmotion(conversation.start) ?? undefined,
    end: toEmotion(conversation.end) ?? undefined,
    startLevel: toLevel(conversation.startLevel),
    endLevel: toLevel(conversation.endLevel),
    startRelief: toLevel(conversation.startStabilityScore),
    endRelief: toLevel(conversation.endStabilityScore),
    startScores: conversation.startScores ?? undefined,
    endScores: conversation.endScores ?? undefined,
    emotionTurns: conversation.emotionTurns,
    keywords: conversation.keywords ?? [],
    summary: conversation.summary ?? undefined,
  }
}

/**
 * 월별 리포트 불러오기: GET /reports/monthly?month=YYYY-MM
 * - 돌려주는 값: 날짜('YYYY-MM-DD') → 화면용 기록. 실패하면 null
 * - 감정 · 긍부정 · 변화가 있는 날만 '대화가 있던 날'로 표시 (만족도만 있는 날은 점수만 넣음)
 */
export function fetchMonthlyReport({ year, month }: YearMonth) {
  const key = `${year}-${String(month).padStart(2, '0')}`
  return trySync(async () => {
    const response = await apiRequest<MonthlyReportResponse>(`${reportsPath()}/monthly?month=${key}`)
    const records = new Map<string, ReportRecord>()
    for (const day of response?.days ?? []) {
      const emotion = toEmotion(day.emotion)
      const sentiment = toSentiment(day.sentiment)
      const change = toChange(day.change)
      records.set(day.date, {
        score: day.score,
        ...(emotion || sentiment || change ? { emotion, conversation: { sentiment }, change } : {}),
      })
    }
    return records
  })
}

/**
 * 날짜별 리포트 불러오기: GET /reports/daily?date=YYYY-MM-DD
 * - 날짜를 눌렀을 때 아래 일일 기록 패널에 쓸 값 (그날 대화 전부). 실패하면 null
 */
export function fetchDailyReport(dateKey: string) {
  return trySync(async () => {
    const response = await apiRequest<DailyReportResponse>(`${reportsPath()}/daily?date=${dateKey}`)
    const conversations = (response.conversations ?? []).map(toConversation)
    const last = conversations[conversations.length - 1]
    const routines: NonNullable<ReportRecord['routines']> = {}
    for (const kind of ['bed', 'wake'] as const) {
      const items = response.routines?.[kind]
      if (items?.length) routines[kind] = toReportRoutines(kind, items)
    }
    const record: ReportRecord = {
      score: response.score,
      ...(last ? { emotion: last.end ?? null, conversation: last, conversations } : {}),
      ...(Object.keys(routines).length ? { routines } : {}),
    }
    return record
  })
}
