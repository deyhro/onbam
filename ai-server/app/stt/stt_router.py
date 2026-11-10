# HTTP 요청 처리

import os
import tempfile

from fastapi import APIRouter, UploadFile, File, HTTPException
from starlette.concurrency import run_in_threadpool

from .stt_service import transcribe_audio

router = APIRouter(
    prefix="/stt",
    tags=["STT"]
)

@router.post("/transcribe")
async def transcribe(file : UploadFile = File(...)):
    # 지원하는 파일 형식
    allowed_extensions = {".wav", ".mp3", ".m4a", ".webm"}

    extension = os.path.splitext(file.filename or "")[1].lower()

    if extension not in allowed_extensions :
        raise HTTPException(
            status_code=400,
            detail= "지원하지 않는 음성 파일 형식입니다."
        )

    temp_path = None

    try :
        # 업로드 파일을 임시 파일로 저장
        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=extension
        ) as temp:
            temp_path = temp.name

            # 메모리 사용량 제한을 위해 나눠서 기록
            while chunk := await file.read(1024*1024):
                temp.write(chunk)

        # 동기 STT 처리를 스레드풀에서 실행
        result = await run_in_threadpool(
            transcribe_audio,
            temp_path
        )

        return result
    
    except Exception:
        raise HTTPException(
            status_code=500,
            detail="음성 인식 처리 중 오류가 발생했습니다."
        )

    finally:
        await file.close()

        # 처리 후 임시 파일 삭제
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)