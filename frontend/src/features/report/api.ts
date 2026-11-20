/**
 * [features/report/api.ts] 리포트 기능 API
 * - 리포트 화면(EmotionReportPage)의 달력과 일일 기록 패널에 쓸 값을 서버에서 받아옴
 * - 명세(PDF 6번) 기준. 백엔드 구현 필요 (응답 모양은 아래 타입대로 맞춰야 함)
 *   GET /api/users/{userId}/reports/monthly?month=YYYY-MM   → MonthlyReportResponse
 *   GET /api/users/{userId}/reports/daily?date=YYYY-MM-DD   → DailyReportResponse
 * - 감정 값은 화면에서 쓰는 영어 이름으로 보냄 (DB emotion_analyses.emotion_label 한글 → 영어)
 *   기쁨=happy, 분노=anger, 슬픔=sad, 상처=disgust, 불안=fear, 당황=surprise, 감정 없음=null
 * - sentiment(긍정/부정), arousal(각성도)는 DB 에 컬럼이 없음 → 백엔드·AI 담당이 계산 방법을 정해야 함
 * - 서버가 꺼져 있거나 API 가 없으면 null 을 돌려주고, 화면은 지금처럼 기기 저장값(개발 모드는 예시)으로 그림 (trySync)
 */
import { apiRequest, trySync } from '../../api/client'
import type { BamtoriId } from '../../constants/bamtori'
import { BAMTORI_BY_ID } from '../../constants/bamtori'
import type { EmotionId } from '../../constants/emotions'
import { EMOTION_BY_ID } from '../../constants/emotions'
import { getUserId } from '../auth/tokenStorage'
import type { Arousal, ConversationDetails, EmotionScores, ReportRecord, Sentiment } from './reportDay'
import type { YearMonth } from './reportMonth'

/** 월별 리포트의 하루 (기록이 있는 날만 보내면 됨) */
export type MonthlyReportDay = {
  date: string // 'YYYY-MM-DD'
  emotion: EmotionId | null // 그날 대화가 끝난 뒤 가장 강한 감정 (달력 칸 색)
  sentiment: Sentiment | null // 'positive' 긍정 / 'negative' 부정 (달력 점 색)
  score: number | null // 수면 만족도 0~100
}

/** 월별 리포트 응답 (백엔드가 이 모양으로 응답해야 함) */
export type MonthlyReportResponse = {
  month: string // 'YYYY-MM'
  days: MonthlyReportDay[]
}

/** 날짜별 리포트의 대화 분석 결과 */
export type DailyConversationResponse = {
  bamtori: BamtoriId | null // 그날 대화한 밤토리 (DANBAM, TANBAM, KKULBAM, BYEOLBAM)
  start: EmotionId | null // 대화를 시작할 때의 감정
  startArousal: Arousal | null // 첫 감정의 각성도 'high' / 'low'
  endArousal: Arousal | null // 마지막 감정의 각성도
  startScores: EmotionScores | null // 첫 감정 분석 점수 6개 (0~100)
  endScores: EmotionScores | null // 마지막 감정 분석 점수 6개 (0~100)
  keywords: string[] // 대화 키워드
  summary: string | null // 대화 요약
}

/** 날짜별 리포트 응답 (백엔드가 이 모양으로 응답해야 함) */
export type DailyReportResponse = {
  date: string // 'YYYY-MM-DD'
  emotion: EmotionId | null
  sentiment: Sentiment | null
  score: number | null
  conversation: DailyConversationResponse | null // 대화가 없던 날은 null
}

function reportsPath() {
  const userId = getUserId()
  if (userId == null) throw new Error('로그인 정보가 없어요')
  return `/api/users/${userId}/reports`
}

/** 서버가 모르는 감정 이름을 보내도 화면이 깨지지 않도록 확인 */
const toEmotion = (value: unknown): EmotionId | null =>
  typeof value === 'string' && value in EMOTION_BY_ID ? (value as EmotionId) : null

const toSentiment = (value: unknown): Sentiment | undefined =>
  value === 'positive' || value === 'negative' ? value : undefined

const toArousal = (value: unknown): Arousal | undefined =>
  value === 'high' || value === 'low' ? value : undefined

const toBamtori = (value: unknown): BamtoriId | undefined =>
  typeof value === 'string' && value in BAMTORI_BY_ID ? (value as BamtoriId) : undefined

/** 대화 분석 결과를 화면용 값으로 (null 인 항목은 빼서 화면이 '없음'으로 그리게 함) */
function toConversation(sentiment: unknown, conversation: DailyConversationResponse | null): ConversationDetails {
  return {
    sentiment: toSentiment(sentiment),
    ...(conversation && {
      bamtori: toBamtori(conversation.bamtori),
      start: toEmotion(conversation.start) ?? undefined,
      startArousal: toArousal(conversation.startArousal),
      endArousal: toArousal(conversation.endArousal),
      startScores: conversation.startScores ?? undefined,
      endScores: conversation.endScores ?? undefined,
      keywords: conversation.keywords ?? [],
      summary: conversation.summary ?? undefined,
    }),
  }
}

/**
 * 월별 리포트 불러오기: GET /reports/monthly?month=YYYY-MM
 * - 돌려주는 값: 날짜('YYYY-MM-DD') → 화면용 기록. 실패하면 null
 * - 감정·긍부정이 있는 날만 '대화가 있던 날'로 표시 (만족도만 있는 날은 점수만 넣음)
 */
export function fetchMonthlyReport({ year, month }: YearMonth) {
  const key = `${year}-${String(month).padStart(2, '0')}`
  return trySync(async () => {
    const response = await apiRequest<MonthlyReportResponse>(`${reportsPath()}/monthly?month=${key}`)
    const records = new Map<string, ReportRecord>()
    for (const day of response?.days ?? []) {
      const emotion = toEmotion(day.emotion)
      const sentiment = toSentiment(day.sentiment)
      records.set(day.date, {
        score: day.score,
        ...(emotion || sentiment ? { emotion, conversation: { sentiment } } : {}),
      })
    }
    return records
  })
}

/**
 * 날짜별 리포트 불러오기: GET /reports/daily?date=YYYY-MM-DD
 * - 날짜를 눌렀을 때 아래 일일 기록 패널에 쓸 값. 실패하면 null
 */
export function fetchDailyReport(dateKey: string) {
  return trySync(async () => {
    const response = await apiRequest<DailyReportResponse>(`${reportsPath()}/daily?date=${dateKey}`)
    const emotion = toEmotion(response.emotion)
    const hasConversation = response.conversation != null || emotion !== null || toSentiment(response.sentiment)
    const record: ReportRecord = {
      score: response.score,
      ...(hasConversation ? { emotion, conversation: toConversation(response.sentiment, response.conversation) } : {}),
    }
    return record
  })
}
