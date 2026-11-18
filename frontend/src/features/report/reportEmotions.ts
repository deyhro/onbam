import { EMOTIONS, type EmotionId } from '../../constants/emotions'

export type ReportEmotionId = Exclude<EmotionId, 'neutral'>

export const isReportEmotion = (id: EmotionId | null): id is ReportEmotionId =>
  id !== null && id !== 'neutral'

const labels: Record<ReportEmotionId, string> = {
  happy: '기쁨',
  anger: '분노',
  sad: '슬픔',
  disgust: '상처',
  fear: '불안',
  surprise: '당황',
}

export const REPORT_EMOTIONS = EMOTIONS.flatMap((emotion) => {
  const { id } = emotion
  return isReportEmotion(id) ? [{ ...emotion, id, label: labels[id] }] : []
})

export const EMOTION_BY_ID = Object.fromEntries(
  REPORT_EMOTIONS.map((emotion) => [emotion.id, emotion]),
) as Record<ReportEmotionId, (typeof REPORT_EMOTIONS)[number]>
