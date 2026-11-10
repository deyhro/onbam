import time
from pathlib import Path
from faster_whisper import WhisperModel

# 현재 파일 기준 음성 파일 경로
audio_path = Path(__file__).parent / "5ebd3dd7c38c123b9ec6deba.wav"

# STT 모델 로드
model = WhisperModel(
    "base",
    device="cpu",
    compute_type="int8"
)

# 음성 인식 시작
start_time = time.perf_counter()

segments, info = model.transcribe(
    str(audio_path),
    language="ko",
    beam_size=5,
    vad_filter=True
)

# 음성 -> 텍스트 변환
text = " ".join(
    segment.text.strip()
    for segment in segments
)

elapsed = time.perf_counter() - start_time

print("인식 결과 : ", text)
print("음성 길이 : ", round(info.duration, 2), "초")
print("처리 시간 : ", round(elapsed, 2), "초")