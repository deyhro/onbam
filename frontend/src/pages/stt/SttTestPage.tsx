
import { useRef, useState } from 'react'

export default function SttTestPage() {
    const recorderRef = useRef<MediaRecorder | null>(null)
    const chunksRef = useRef<Blob[]>([])
    const streamRef = useRef<MediaStream | null>(null)

    const [recording, setRecording] = useState(false)
    const [loading, setLoading] = useState(false)
    const [result, setResult] = useState('')
    const [error, setError] = useState('')

    // 녹음 시작
    const startRecording = async () => {
        setError('')
        setResult('')

        try {
            if (!window.MediaRecorder) {
                throw new Error('이 브라우저는 녹음을 지원하지 않습니다.')
            }

            const stream = await navigator.mediaDevices.getUserMedia({
                audio: true
            })

            streamRef.current = stream

            const mimeType = [
                'audio/webm;codecs=opus',
                'audio/webm',
                'audio/mp4'
            ].find(type => MediaRecorder.isTypeSupported(type))

            const recorder = new MediaRecorder(
                stream,
                mimeType ? { mimeType } : undefined
            )

            chunksRef.current = []

            recorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    chunksRef.current.push(event.data)
                }
            }

            recorder.onstop = async () => {
                setRecording(false)

                streamRef.current?.getTracks().forEach(track => track.stop())
                streamRef.current = null

                const audioBlob = new Blob(chunksRef.current, {
                    type: recorder.mimeType
                })

                if (audioBlob.size === 0) {
                    setError('녹음된 음성이 없습니다.')
                    return
                }

                await sendAudio(audioBlob)
            }

            recorder.start()
            recorderRef.current = recorder
            setRecording(true)

        } catch (err) {
            streamRef.current?.getTracks().forEach(track => track.stop())
            streamRef.current = null
            setError(err instanceof Error ? err.message : '마이크 실행 실패')
        }
    }

    // 녹음 종료
    const stopRecording = () => {
        if (recorderRef.current?.state === 'recording') {
            recorderRef.current.stop()
        }
    }

    // FastAPI로 전송
    const sendAudio = async (audioBlob: Blob) => {
        setLoading(true)

        try {
            const formData = new FormData()

            const extension = audioBlob.type.includes('mp4')
                ? 'm4a'
                : 'webm'

            formData.append(
                'file',
                audioBlob,
                `recording.${extension}`
            )

            const response = await fetch(
                'http://127.0.0.1:8000/stt/transcribe',
                {
                    method: 'POST',
                    body: formData
                }
            )

            if (!response.ok) {
                throw new Error(`STT API 오류: ${response.status}`)
            }

            const data: { text: string } = await response.json()
            setResult(data.text)

        } catch (err) {
            setError(err instanceof Error ? err.message : '음성 전송 실패')
        } finally {
            setLoading(false)
        }
    }

    return (
        <main style={{
            maxWidth: 480,
            margin: '60px auto',
            padding: 24,
            fontFamily: 'sans-serif'
        }}>
            <h1>ONBAM STT 테스트</h1>
            <p>마이크로 말한 내용을 텍스트로 변환합니다.</p>

            {!recording ? (
                <button
                    onClick={startRecording}
                    disabled={loading}
                >
                    🎤 녹음 시작
                </button>
            ) : (
                <button onClick={stopRecording}>
                    ⏹ 녹음 종료
                </button>
            )}

            {recording && <p>🔴 녹음 중...</p>}
            {loading && <p>음성을 분석하고 있습니다...</p>}

            {result && (
                <section>
                    <h3>STT 인식 결과</h3>
                    <p>{result}</p>
                </section>
            )}

            {error && <p style={{ color: 'red' }}>{error}</p>}
        </main>
    )
}
