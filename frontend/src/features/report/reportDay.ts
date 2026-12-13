/**
 * [features/report/reportDay.ts] 리포트 하루치 기록의 모양과 만드는 함수
 * - 실제 기록(서버 리포트 · 기기 저장값)만 씀. 가짜 예시 기록은 만들지 않음
 * - 하루에 대화를 여러 번 하면 conversations 에 시작 시각 순서로 쌓임
 * - change(악화 · 유지 · 완화): 서버가 준 값, 없으면 그날 마지막 대화로 계산 (features/report/emotionRecovery)
 */
import type { BamtoriId } from '../../constants/bamtori'
import type { EmotionId } from '../../constants/emotions'
import { dayChange } from './emotionRecovery'
import type { ReportEmotionId } from './reportEmotions'
import type { RoutineKind } from '../../constants/routines'
import type { ReportRoutineItem } from './reportRoutines'

/** 대화가 끝난 뒤 감정 분석 모델이 매긴 긍정/부정 (예전 서버 값) */
export type Sentiment = 'positive' | 'negative'

/** 방사형 차트에 쓰는 감정 6개의 점수 (0~100) */
export type EmotionScores = Record<ReportEmotionId, number>
export type EmotionTurn = {
  preview: string
  scores: EmotionScores & { neutral?: number }
  arousalScore?: number | null
  negativeArousalScore?: number | null
}

/** 하루 동안 감정 상태가 어떻게 달라졌는지 (월간 달력 점): 악화 · 유지 · 완화 */
export type EmotionChange = 'worse' | 'same' | 'better'

/** 대화 한 번의 기록 (하루에 여러 번 대화하면 여러 개) */
export type ConversationDetails = {
  /** 대화를 시작한 시각 'HH:MM' 24시 기준 (일일 리포트 대화 제목) */
  startedAt?: string
  /**
   * 대화를 실제로 시작한 날짜 'YYYY-MM-DD' (서버 startedAt 의 날짜 부분, 11/30 추가)
   * - 새벽 대화는 정오 규칙으로 전날 리포트에 들어가서, 리포트 날짜와 다를 수 있음 (예: 11/23 리포트의 11/24 01:30 대화)
   * - 없으면(10월 예시 · 시각만 받은 경우) 화면이 리포트 날짜를 씀
   */
  startedDate?: string
  start?: EmotionId
  /** 대화를 마칠 때의 감정 */
  end?: EmotionId
  /** 대화 시작 · 끝에 가장 크게 느낀 감정의 값 0~100 (없으면 감정 점수 중 가장 큰 값으로 계산) */
  startLevel?: number
  endLevel?: number
  /** 감정 완화 점수 0~100 (0 = 악화, 100 = 완화). 백엔드가 대화 시작 · 끝 채팅을 분석해 저장한 값 */
  startRelief?: number
  endRelief?: number
  keywords?: readonly string[]
  summary?: string
  /** 그날 대화한 밤토리 */
  bamtori?: BamtoriId
  /** 대화가 끝난 뒤 모델이 판단한 긍정/부정 (예전 서버 값) */
  sentiment?: Sentiment
  /** 첫 감정 분석 점수 (방사형 차트의 연한 점선) */
  startScores?: EmotionScores
  /** 마지막 감정 분석 점수 (방사형 차트의 진한 실선) */
  endScores?: EmotionScores
  emotionTurns?: readonly EmotionTurn[]
}

export type ReportRecord = {
  emotion?: EmotionId | null
  score?: number | null
  /** 마지막 대화 (예전 구조 · 기기 저장값과 호환) */
  conversation?: ConversationDetails
  /** 그날 대화 전부 (시작 시각 순서). 있으면 conversation 보다 우선 */
  conversations?: ConversationDetails[]
  /** 서버가 계산해서 준 하루 변화 (없으면 대화 값으로 계산) */
  change?: EmotionChange
  /** 그날 실천한 루틴 (예시 기록용. 없으면 이 기기에 저장된 루틴 기록을 씀) */
  routines?: Partial<Record<RoutineKind, ReportRoutineItem[]>>
}

export type ReportDay = {
  date: Date
  emotion: EmotionId | null
  score: number | null
  /** 마지막 대화 */
  conversation?: ConversationDetails
  /** 그날 대화 전부 (시작 시각 순서, 마지막이 맨 끝) */
  conversations: ConversationDetails[]
  /** 하루 변화 (달력 점: 악화 · 유지 · 완화). 없으면 그날은 달력에서 고를 수 없음 */
  change?: EmotionChange
  /** 그날 실천한 루틴 (기록에 있으면 그 값, 없으면 화면이 기기 저장값을 읽음) */
  routines?: Partial<Record<RoutineKind, ReportRoutineItem[]>>
}

/** 그날의 실제 기록(actual)으로 리포트 하루치를 만듦. 기록이 없으면 빈 하루 */
export function resolveReportDay(date: Date, actual?: ReportRecord): ReportDay {
  const conversations: ConversationDetails[] = actual?.conversations ?? (actual?.conversation ? [actual.conversation] : [])
  return {
    date,
    emotion: actual?.emotion ?? null,
    conversation: conversations[conversations.length - 1],
    conversations,
    change: actual?.change ?? dayChange(conversations),
    routines: actual?.routines,
    score: actual?.score ?? null,
  }
}
