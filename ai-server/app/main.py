
from fastapi import FastAPI

app = FastAPI(
    title="ONBAM AI Server",
    description="온밤 감정 분석 및 챗봇 AI 서버",
    version="0.1.0"
)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "onbam-ai-server"
    }
