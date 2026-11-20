import type { BamtoriId } from '../../constants/bamtori'
import type { EmotionId } from '../../constants/emotions'
import { isReportEmotion, REPORT_EMOTIONS, type ReportEmotionId } from './reportEmotions'

/** 대화가 끝난 뒤 감정 분석 모델이 매긴 긍정/부정 (캘린더 점 색) */
export type Sentiment = 'positive' | 'negative'

/** 감정의 각성도 (높음/낮음 2단계) */
export type Arousal = 'high' | 'low'

/** 방사형 차트에 쓰는 감정 6개의 점수 (0~100) */
export type EmotionScores = Record<ReportEmotionId, number>

export type ConversationDetails = {
  start?: EmotionId
  keywords?: readonly string[]
  summary?: string
  /** 그날 대화한 밤토리 */
  bamtori?: BamtoriId
  /** 대화가 끝난 뒤 모델이 판단한 긍정/부정 */
  sentiment?: Sentiment
  /** 첫 감정의 각성도 */
  startArousal?: Arousal
  /** 마지막 감정의 각성도 */
  endArousal?: Arousal
  /** 첫 감정 분석 점수 (방사형 차트의 연한 점선) */
  startScores?: EmotionScores
  /** 마지막 감정 분석 점수 (방사형 차트의 진한 실선) */
  endScores?: EmotionScores
}

export type ReportRecord = {
  emotion?: EmotionId | null
  score?: number | null
  conversation?: ConversationDetails
}

export type ReportDay = {
  date: Date
  source: 'actual' | 'example' | 'empty'
  emotion: EmotionId | null
  score: number | null
  isExampleScore: boolean
  conversation?: ConversationDetails
}

const scenes = [
  ['일정', '오늘의 일정을 되짚으며'],
  ['산책', '잠깐 산책했던 시간을 떠올리며'],
  ['휴식', '쉬는 동안 떠오른 생각을 정리하며'],
  ['대화', '오늘 나눈 이야기를 돌아보며'],
  ['일상', '하루를 마무리하며'],
  ['계획', '내일 할 일을 살펴보며'],
] as const

const perspectives = [
  ['계기', '마음이 달라진 순간을 이야기했어요.'],
  ['돌아보기', '오래 기억에 남은 일을 천천히 돌아봤어요.'],
  ['표현', '속으로만 생각하던 마음을 말로 표현했어요.'],
  ['정리', '여러 생각 중 마음에 가장 남은 것을 골라 봤어요.'],
  ['기록', '잊기 전에 남겨 두고 싶은 순간을 짚어 봤어요.'],
  ['발견', '미처 알아차리지 못했던 감정을 살펴봤어요.'],
] as const

const moods: Record<ReportEmotionId, { start: ReportEmotionId; topic: string; reflection: string }> = {
  happy: { start: 'fear', topic: '기쁨', reflection: '걱정했던 일이 생각보다 잘 풀려 한결 가벼운 마음으로 대화를 마쳤어요.' },
  anger: { start: 'surprise', topic: '분노', reflection: '예고 없는 결정에 왜 화가 났는지 살피고, 다음에는 어떤 점을 이야기하고 싶은지 정리했어요.' },
  sad: { start: 'disgust', topic: '슬픔', reflection: '마음에 걸린 일을 다시 떠올리니 서운함 아래에 있던 슬픔이 느껴졌어요.' },
  disgust: { start: 'anger', topic: '상처', reflection: '처음에는 화가 났지만, 존중받지 못했다고 느낀 순간이 특히 상처로 남았어요.' },
  fear: { start: 'surprise', topic: '불안', reflection: '예상과 달라진 일이 걱정되어 미리 확인할 수 있는 부분을 하나씩 짚었어요.' },
  surprise: { start: 'happy', topic: '당황', reflection: '기분 좋게 지나던 중 예상 밖의 소식을 들어 잠시 어떻게 답할지 몰랐어요.' },
}

function exampleConversation(date: Date, emotion: ReportEmotionId): ConversationDetails {
  const index = date.getDate() - 1
  const [scene, opening] = scenes[(index + date.getMonth()) % scenes.length]
  const [angle, action] = perspectives[Math.floor(index / scenes.length)]
  const { start, topic, reflection } = moods[emotion]
  return { start, keywords: [scene, topic, angle], summary: `${opening} ${action} ${reflection}` }
}

// ===== 예시 감정 분석 값 (API 연결 전까지 개발용) =====
// 날짜로 값을 정해서 새로고침해도 같은 값이 나옴
const EXAMPLE_BAMTORIS: readonly BamtoriId[] = ['DANBAM', 'TANBAM', 'KKULBAM', 'BYEOLBAM']
const POSITIVE_EXAMPLES: readonly ReportEmotionId[] = ['happy', 'surprise']
const HIGH_AROUSAL_EXAMPLES: readonly ReportEmotionId[] = ['anger', 'fear', 'surprise']

/** 날짜 + 순번으로 0 이상 max 미만의 고정된 숫자를 만듦 */
function seeded(date: Date, salt: number, max: number) {
  const seed = date.getFullYear() * 400 + date.getMonth() * 32 + date.getDate() + salt * 97
  return (seed * 2654435761 >>> 0) % max
}

/** 가장 강한 감정(main)은 55~84점, 나머지는 5~34점인 예시 점수 */
function exampleScores(date: Date, main: ReportEmotionId, salt: number): EmotionScores {
  return Object.fromEntries(REPORT_EMOTIONS.map(({ id }, index) => [
    id,
    id === main ? 55 + seeded(date, salt + index, 30) : 5 + seeded(date, salt + index, 30),
  ])) as EmotionScores
}

const arousalOf = (emotion: ReportEmotionId): Arousal =>
  HIGH_AROUSAL_EXAMPLES.includes(emotion) ? 'high' : 'low'

/** 예시 대화에 밤토리·긍부정·각성도·감정 점수를 채움 (이미 값이 있으면 그대로 둠) */
function withExampleAnalysis(date: Date, emotion: ReportEmotionId, conversation: ConversationDetails): ConversationDetails {
  const first = conversation.start ?? null
  const start = isReportEmotion(first) ? first : emotion
  return {
    bamtori: EXAMPLE_BAMTORIS[seeded(date, 0, EXAMPLE_BAMTORIS.length)],
    sentiment: POSITIVE_EXAMPLES.includes(emotion) ? 'positive' : 'negative',
    startArousal: arousalOf(start),
    endArousal: arousalOf(emotion),
    startScores: exampleScores(date, start, 1),
    endScores: exampleScores(date, emotion, 2),
    ...conversation,
  }
}

export function resolveReportDay(date: Date, actual?: ReportRecord, example?: ReportRecord): ReportDay {
  const hasActualConversation = actual?.emotion != null || actual?.conversation !== undefined
  const emotion = (hasActualConversation ? actual?.emotion : example?.emotion) ?? null
  const exampleDetails = example?.conversation ?? (isReportEmotion(emotion) ? exampleConversation(date, emotion) : undefined)
  const conversation = hasActualConversation
    ? actual?.conversation
    : exampleDetails && isReportEmotion(emotion) ? withExampleAnalysis(date, emotion, exampleDetails) : exampleDetails
  const score = actual?.score ?? example?.score ?? null
  return {
    date,
    source: hasActualConversation ? 'actual' : emotion !== null || conversation ? 'example' : 'empty',
    emotion,
    conversation,
    score,
    isExampleScore: actual?.score == null && score !== null,
  }
}
