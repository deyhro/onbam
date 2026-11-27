const apiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8081'
const emotionUrl = (import.meta.env.VITE_EMOTION_URL as string | undefined)
  ?? `${new URL(apiUrl).protocol}//${new URL(apiUrl).hostname}:8000`

export type EmotionAnalysis = {
  probabilities: Record<string, number>
  emotions: string[]
  emotion_intensity: string[]
  arousal_score: number
  arousal_state: string
  llm_guide: string
}

export async function analyzeEmotion(text: string): Promise<EmotionAnalysis> {
  const response = await fetch(`${emotionUrl}/emotion/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  if (!response.ok) throw new Error(`감정 분석 요청 실패 (${response.status})`)
  return response.json() as Promise<EmotionAnalysis>
}
