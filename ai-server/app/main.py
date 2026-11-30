
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.emotion import router as emotion_router
from app.chat import router as chat_router
from app.stt import router as stt_router

app = FastAPI(
    title="ONBAM AI Server",
    description="온밤 감정 분석 및 챗봇 AI 서버",
    version="0.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost",
        "https://localhost",
        "capacitor://localhost"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

app.include_router(stt_router)
app.include_router(emotion_router)
app.include_router(chat_router)

@app.get("/")
def root():
    return {"message" : "ONBAM AI Server Running"}

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "onbam-ai-server"
    }
