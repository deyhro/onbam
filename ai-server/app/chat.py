"""HTTP endpoints for the ONBAM chatbot prototype."""

from functools import lru_cache
import json
import os
from pathlib import Path
from queue import Queue
from threading import Thread
from typing import Annotated, Any

from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.chatbot_engine import EmotionAnalyzer, OnbamChatbot

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

router = APIRouter(prefix="/chat", tags=["chat"])


class ReplyRequest(BaseModel):
    user_message: str = Field(min_length=1, max_length=1000)
    persona_id: str = "DANBAM"
    speech_style: str | None = None
    history: list[dict[str, str]] = Field(default_factory=list)
    recent_stability_scores: list[Annotated[int, Field(ge=0, le=100)]] = Field(default_factory=list, max_length=3)
    rest_offer_shown: bool = False
    user_memory: dict[str, Any] | None = None
    voice_rest_confirmation: bool = False


class SummaryRequest(BaseModel):
    messages: list[dict[str, str]] = Field(default_factory=list)
    emotion_logs: list[dict[str, Any]] = Field(default_factory=list)


@lru_cache(maxsize=1)
def get_chatbot() -> OnbamChatbot:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY 환경 변수가 설정되지 않았습니다.")
    model_name = os.getenv("GEMINI_MODEL", OnbamChatbot.DEFAULT_MODEL)
    return OnbamChatbot(api_key=api_key, analyzer=EmotionAnalyzer(), model_name=model_name)


@router.post("/reply")
async def reply(request: ReplyRequest) -> dict[str, Any]:
    if not request.user_message.strip():
        raise HTTPException(status_code=422, detail="메시지를 입력해 주세요.")
    try:
        chatbot = get_chatbot()
    except (RuntimeError, FileNotFoundError, ImportError) as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return await run_in_threadpool(
        chatbot.generate_reply,
        user_message=request.user_message,
        persona_id=request.persona_id,
        speech_style=request.speech_style,
        history=request.history,
        recent_stability_scores=request.recent_stability_scores,
        rest_offer_shown=request.rest_offer_shown,
        user_memory=request.user_memory,
        voice_rest_confirmation=request.voice_rest_confirmation,
    )


@router.post("/reply/stream")
async def reply_stream(request: ReplyRequest) -> StreamingResponse:
    if not request.user_message.strip():
        raise HTTPException(status_code=422, detail="메시지를 입력해 주세요.")
    try:
        chatbot = get_chatbot()
    except (RuntimeError, FileNotFoundError, ImportError) as error:
        raise HTTPException(status_code=503, detail=str(error)) from error

    def events():
        queue: Queue[dict[str, Any] | None] = Queue()

        def generate():
            try:
                result = chatbot.generate_reply(
                    user_message=request.user_message,
                    persona_id=request.persona_id,
                    speech_style=request.speech_style,
                    history=request.history,
                    recent_stability_scores=request.recent_stability_scores,
                    rest_offer_shown=request.rest_offer_shown,
                    user_memory=request.user_memory,
                    voice_rest_confirmation=request.voice_rest_confirmation,
                    on_chunk=lambda piece: queue.put({"type": "delta", "text": piece}),
                )
                queue.put({"type": "final", "result": result})
            except Exception:
                queue.put({"type": "error", "message": "챗봇 응답을 생성하지 못했습니다."})
            finally:
                queue.put(None)

        Thread(target=generate, daemon=True).start()
        while (event := queue.get()) is not None:
            yield json.dumps(event, ensure_ascii=False) + "\n"

    return StreamingResponse(
        events(),
        media_type="application/x-ndjson",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/summarize")
async def summarize(request: SummaryRequest) -> dict[str, Any]:
    try:
        chatbot = get_chatbot()
    except (RuntimeError, FileNotFoundError, ImportError) as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return await run_in_threadpool(chatbot.summarize_session, request.messages, request.emotion_logs)
