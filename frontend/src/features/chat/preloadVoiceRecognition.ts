import type { MicVAD } from '@ricky0123/vad-web'

// 스플래시에서 모델과 ONNX 실행 환경까지 준비한다. startOnLoad: false이므로
// 마이크 권한 요청과 AudioContext 생성은 음성 채팅을 열 때까지 하지 않는다.
let prepared: Promise<MicVAD> | null = null
let available: MicVAD | null = null

function createVoiceRecognition() {
  return import('@ricky0123/vad-web').then(({ MicVAD }) => MicVAD.new({
    model: 'v5',
    startOnLoad: false,
    baseAssetPath: `${import.meta.env.BASE_URL}vad/`,
    onnxWASMBasePath: `${import.meta.env.BASE_URL}vad/`,
    positiveSpeechThreshold: 0.5,
    negativeSpeechThreshold: 0.35,
    redemptionMs: 1000,
    preSpeechPadMs: 800,
    minSpeechMs: 350,
    submitUserSpeechOnPause: false,
  }))
}

export function preloadVoiceRecognition(): Promise<MicVAD> {
  if (!prepared) {
    prepared = createVoiceRecognition()
      .then((vad) => {
        available = vad
        return vad
      })
      .catch((error: unknown) => {
        prepared = null
        throw error
      })
  }
  return prepared
}

// 준비 중 화면이 사라지면 인스턴스를 가져가지 않아 다음 음성 채팅에서 쓸 수 있다.
export async function takeVoiceRecognition(isActive: () => boolean): Promise<MicVAD | null> {
  const vad = await preloadVoiceRecognition()
  if (!isActive()) return null
  if (available === vad) {
    available = null
    prepared = null
    return vad
  }
  // 동시에 여러 음성 화면이 열려도 같은 인스턴스를 공유하지 않는다.
  return createVoiceRecognition()
}
