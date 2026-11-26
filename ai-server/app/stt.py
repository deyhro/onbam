"""Transcribe one VAD-delimited utterance at a time."""

from functools import lru_cache
from io import BytesIO
import os
from threading import Lock

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from faster_whisper import WhisperModel

router = APIRouter(prefix="/stt", tags=["stt"])

MAX_AUDIO_BYTES = 10 * 1024 * 1024
_transcribe_lock = Lock()


@lru_cache(maxsize=1)
def get_model() -> WhisperModel:
    """Load the model once; its first use may download model weights."""
    return WhisperModel(
        os.getenv("STT_MODEL_SIZE", "small"),
        device=os.getenv("STT_DEVICE", "cpu"),
        compute_type=os.getenv("STT_COMPUTE_TYPE", "int8"),
    )


def transcribe(audio: bytes) -> dict[str, str]:
    # Only one CPU inference at a time. Keep the shared model loaded between requests.
    with _transcribe_lock:
        segments, _ = get_model().transcribe(
            BytesIO(audio),
            language="ko",
            task="transcribe",
            vad_filter=False,  # The frontend already sends a VAD-delimited utterance.
            condition_on_previous_text=False,
        )
        return {"text": " ".join(segment.text.strip() for segment in segments).strip()}


@router.post("")
async def transcribe_utterance(file: UploadFile = File(...)) -> dict[str, str]:
    if file.content_type not in {"audio/wav", "audio/wave", "audio/x-wav"}:
        raise HTTPException(status_code=415, detail="WAV audio is required")

    audio = await file.read(MAX_AUDIO_BYTES + 1)
    await file.close()
    if not audio or len(audio) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio is empty or too large")
    if not audio.startswith(b"RIFF") or audio[8:12] != b"WAVE":
        raise HTTPException(status_code=422, detail="Invalid WAV audio")

    return await run_in_threadpool(transcribe, audio)
