import type { MicVAD } from '@ricky0123/vad-web'
import { useEffect, useRef, useState } from 'react'
import { transcribeSpeech } from './sttApi'

export type VoiceStatus = 'starting' | 'listening' | 'speaking' | 'transcribing' | 'responding' | 'muted' | 'error'

// MicVAD supplies mono 16 kHz audio. Reject brief background sounds while
// allowing quieter speech from a laptop microphone to reach STT.
const FRAME_SAMPLES = 320 // 20 ms
const MIN_FRAME_RMS = 0.006
const MIN_AUDIBLE_FRAMES = 6 // 120 ms

function hasSufficientLevel(audio: Float32Array): boolean {
  let audibleFrames = 0
  for (let offset = 0; offset + FRAME_SAMPLES <= audio.length; offset += FRAME_SAMPLES) {
    let energy = 0
    for (let index = offset; index < offset + FRAME_SAMPLES; index++) {
      energy += audio[index] * audio[index]
    }
    if (Math.sqrt(energy / FRAME_SAMPLES) >= MIN_FRAME_RMS) {
      audibleFrames++
      if (audibleFrames >= MIN_AUDIBLE_FRAMES) return true
    }
  }
  return false
}

function requestMicrophone(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  })
}

export function useVoiceRecognition(muted: boolean, onTranscript: (text: string) => Promise<void>, suspended = false) {
  const [status, setStatus] = useState<VoiceStatus>(muted ? 'muted' : 'starting')
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const vadRef = useRef<MicVAD | null>(null)

  useEffect(() => {
    if (muted || suspended) return

    let active = true
    let speaking = false
    let processing = false
    const queue: Float32Array[] = []
    const abort = new AbortController()

    const processQueue = async () => {
      if (processing) return
      processing = true
      while (active && queue.length > 0) {
        const audio = queue.shift()!
        if (!speaking) setStatus('transcribing')
        try {
          const text = await transcribeSpeech(audio, abort.signal)
          if (active && text) {
            setStatus('responding')
            await onTranscript(text)
          }
        } catch (cause) {
          if (active) {
            setError(cause instanceof Error ? cause.message : '음성 인식에 실패했어요.')
            setStatus('error')
          }
        }
      }
      processing = false
      if (active && !speaking && queue.length === 0) setStatus((current) => current === 'error' ? current : 'listening')
    }

    const start = async () => {
      try {
        const { MicVAD } = await import('@ricky0123/vad-web')
        if (!active) return
        const vad = await MicVAD.new({
          model: 'v5',
          startOnLoad: true,
          baseAssetPath: `${import.meta.env.BASE_URL}vad/`,
          onnxWASMBasePath: `${import.meta.env.BASE_URL}vad/`,
          getStream: requestMicrophone,
          resumeStream: requestMicrophone,
          positiveSpeechThreshold: 0.5,
          negativeSpeechThreshold: 0.35,
          redemptionMs: 1000,
          preSpeechPadMs: 800,
          minSpeechMs: 350,
          submitUserSpeechOnPause: false,
          onSpeechStart: () => {
            if (!active) return
            speaking = true
            setError('')
            setStatus('speaking')
          },
          onVADMisfire: () => {
            if (!active) return
            speaking = false
            setStatus(processing ? 'transcribing' : 'listening')
          },
          onSpeechEnd: (audio) => {
            if (!active) return
            speaking = false
            if (!hasSufficientLevel(audio)) {
              setStatus(processing ? 'transcribing' : 'listening')
              return
            }
            queue.push(audio)
            void processQueue()
          },
        })
        if (!active) {
          await vad.destroy()
          return
        }
        vadRef.current = vad
        if (active) setStatus('listening')
      } catch (cause) {
        if (!active) return
        setError(cause instanceof Error ? cause.message : '마이크를 시작할 수 없어요.')
        setStatus('error')
      }
    }
    void start()

    return () => {
      active = false
      abort.abort()
      queue.length = 0
      const vad = vadRef.current
      vadRef.current = null
      if (vad) void vad.destroy()
    }
  }, [muted, suspended, retry, onTranscript])

  return {
    status: muted ? 'muted' as const : suspended ? 'responding' as const : status,
    error,
    retry: () => {
      setStatus('starting')
      setError('')
      setRetry((value) => value + 1)
    },
  }
}
