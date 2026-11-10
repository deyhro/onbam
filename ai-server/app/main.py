
from fastapi import FastAPI
from app.stt.stt_router import router as stt_router

app = FastAPI(
    title="ONBAM AI Server",
    description="온밤 감정 분석 및 챗봇 AI 서버",
    version="0.1.0"
)

app.include_router(stt_router)

@app.get("/")
def root():
    return {"message" : "ONBAM AI Server Running"}

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "onbam-ai-server"
    }
