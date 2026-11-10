# 음성 인식 처리

from pathlib import Path
from faster_whisper import WhisperModel

# 서버 실행 시 모델을 한 번만 로드
model = WhisperModel(
    "base",
    device="cpu",
    compute_type="int8"
)

def transcribe_audio(audio_path:str | Path) -> dict :
    segments, info = model.transcribe(
        str(audio_path),
        language="ko",
        beam_size=5,
        vad_filter=True
    )

    text = " ".join(
        segment.text.strip()
        for segment in segments
    ).strip()

    return {
        "text" : text,
        "language" : info.language,
        "duration" : round(info.duration, 2)
    }