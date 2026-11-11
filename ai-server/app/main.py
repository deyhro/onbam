
from fastapi import FastAPI
from app.stt.stt_router import router as stt_router
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="ONBAM AI Server",
    description="온밤 감정 분석 및 챗봇 AI 서버",
    version="0.1.0"
)

app.include_router(stt_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

@app.get("/")
def root():
    return {"message" : "ONBAM AI Server Running"}

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "onbam-ai-server"
    }
