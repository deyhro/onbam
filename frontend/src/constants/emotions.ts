/**
 * [constants/emotions.ts] 감정 종류와 색상
 * - 감정 리포트의 달력과 비율 막대에서 쓰는 7가지 감정
 * - 색상 값은 styles/tokens.css 의 --emotion-... 변수
 */
export type EmotionId = 'happy' | 'anger' | 'sad' | 'disgust' | 'fear' | 'surprise' | 'neutral'

export type Emotion = { id: EmotionId; label: string; color: string; textColor: string }

export const EMOTIONS: Emotion[] = [
  { id: 'happy', label: '행복', color: 'var(--emotion-happy)', textColor: '#303B60' },
  { id: 'anger', label: '분노', color: 'var(--emotion-anger)', textColor: '#303B60' },
  { id: 'sad', label: '슬픔', color: 'var(--emotion-sad)', textColor: '#303B60' },
  { id: 'disgust', label: '혐오', color: 'var(--emotion-disgust)', textColor: '#303B60' },
  { id: 'fear', label: '공포', color: 'var(--emotion-fear)', textColor: '#FFFFFF' },
  { id: 'surprise', label: '놀람', color: 'var(--emotion-surprise)', textColor: '#303B60' },
  { id: 'neutral', label: '중립', color: 'var(--emotion-neutral)', textColor: '#303B60' },
]

export const EMOTION_BY_ID = Object.fromEntries(EMOTIONS.map((e) => [e.id, e])) as Record<EmotionId, Emotion>
