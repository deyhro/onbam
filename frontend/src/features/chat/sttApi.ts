// Keep the AI host aligned with the selected Spring API host for PC, emulator, and device builds.
const apiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:8081'
const sttUrl = (import.meta.env.VITE_STT_URL as string | undefined)
  ?? `${new URL(apiUrl).protocol}//${new URL(apiUrl).hostname}:8000`

export async function transcribeSpeech(samples: Float32Array, signal?: AbortSignal): Promise<string> {
  // MicVAD returns mono 16 kHz float samples. Send PCM16 WAV to reduce upload size.
  const { utils } = await import('@ricky0123/vad-web')
  const wav = utils.encodeWAV(samples, 1, 16000, 1, 16)
  const data = new FormData()
  data.append('file', new Blob([wav], { type: 'audio/wav' }), 'utterance.wav')

  const response = await fetch(`${sttUrl}/stt`, { method: 'POST', body: data, signal })
  if (!response.ok) throw new Error(`음성 인식 요청 실패 (${response.status})`)
  const result = (await response.json()) as { text: string }
  return result.text.trim()
}
