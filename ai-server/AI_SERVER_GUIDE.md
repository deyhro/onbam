# AI 서버 및 모델 운영 가이드

현재 코드 기준으로 AI 서버를 실행하거나 모델 문제를 확인할 때 필요한 내용을 정리합니다.

## 구성과 요청 흐름

| 구성 요소 | 역할 | 모델을 준비하는 시점 |
|---|---|---|
| FastAPI (`app/main.py`) | 감정 분석, 챗봇, 음성 인식 API 제공 | 서버 시작 시 감정 모델 로드 |
| 감정 분석 (`app/emotion.py`, `app/chatbot_engine.py`) | 한국어 발화를 중립을 포함한 7개 범주로 분류(v6.2 기준)하고 각성도 등을 계산 | 서버 시작 시 로드한 모델을 프로세스 안에서 재사용 |
| 챗봇 (`app/chat.py`, `app/chatbot_engine.py`) | 감정 분석 결과를 반영해 Gemini로 답변 생성 | 첫 챗봇 요청 시 챗봇 객체 생성. 감정 모델은 이미 로드됨 |
| 음성 인식 (`app/stt.py`) | WAV 음성을 한국어 텍스트로 변환 | 첫 STT 요청 시 Whisper 모델 로드. 필요한 가중치를 내려받을 수 있음 |

앱 스플래시 화면은 로그인 상태와 사용자 설정을 확인합니다. 감정 모델을 앱에 내려받거나 스플래시에서 로드하지 않습니다. 앱의 챗봇 요청은 AI 서버의 `/chat/reply/stream`으로 직접 가고, 응답의 `emotion_analysis`를 Spring 백엔드에 대화 내용과 함께 저장합니다. 대화 종료 요약은 Spring 백엔드가 AI 서버의 `/chat/summarize`에 요청합니다. 음성 답변 합성(TTS)은 AI 서버가 아닌 Spring 백엔드에서 처리합니다.

## 실행 전 준비

- Python 3.11과 `ai-server/requirements.txt`의 패키지가 필요합니다.
- 기본 감정 모델은 `ai-server/.models/saved_balanced_model_v6.2/`에 둡니다. `model.safetensors` 유무에 따라 v6.2, `saved_balanced_model_v6`, `saved_model_v5_final` 순으로 선택합니다. 선택된 폴더에는 `config.json`, `model.safetensors`, `tokenizer.json`, `tokenizer_config.json`이 있어야 합니다. 대용량 모델 파일은 Git에 포함하지 않습니다.
- 다른 위치를 쓰려면 AI 서버 **시작 전** `EMOTION_MODEL_PATH`에 모델 폴더 경로를 지정합니다. 감정 모델은 로컬 파일만 읽으며 실행 중 자동으로 내려받지 않습니다.
- 챗봇 답변에는 `GEMINI_API_KEY`가 필요합니다. `ai-server/.env`에 설정하거나 AI 서버 프로세스의 환경 변수로 전달합니다. `GEMINI_MODEL`은 선택 사항이며, 지정하지 않으면 `OnbamChatbot.DEFAULT_MODEL`을 사용합니다. 키와 `.env` 내용은 Git에 올리지 않습니다.

Windows CMD에서 AI 서버만 실행하는 예시:

```cmd
cd ai-server
py -3.11 -m venv .venv
.venv\Scripts\activate.bat
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

저장소 루트의 `run-dev.bat`은 프론트엔드·Spring 백엔드·AI 서버를 함께 실행합니다. 이 스크립트는 AI 서버에 `ai-server/.venv`의 Python을 사용하고 8000번 포트로 실행합니다.

## 시작과 재시작

AI 서버는 FastAPI 시작 단계에서 감정 모델의 토크나이저와 가중치를 CPU 메모리에 올립니다. 로드가 끝난 뒤 요청을 받습니다. 모델 파일이 없거나 형식이 맞지 않아 로드에 실패하면 서버 시작도 실패하므로 먼저 시작 로그를 확인하세요. `/health`가 응답하면 시작 단계는 완료된 상태입니다.

`get_model()`은 프로세스당 한 번 로드한 결과를 캐시합니다. 서버를 재시작하면 다시 로드합니다. 코드 수정 후 `--reload`로 실행 중이면 자동 재시작되며, 그렇지 않으면 수동으로 재시작해야 합니다. 모델 경로·가중치·환경 변수를 바꾼 경우에도 서버를 재시작하세요. 여러 서버 프로세스를 띄우면 각 프로세스가 자기 모델 사본을 메모리에 올립니다.

감정 모델은 시작 시 준비되지만 Gemini API 연결은 그때 검증하지 않습니다. `GEMINI_API_KEY`가 없으면 챗봇 요청에서 503 오류가 납니다. STT 모델도 시작 단계에서 미리 로드하지 않으므로 첫 음성 요청은 더 오래 걸릴 수 있습니다.

## 주요 API와 확인 방법

기본 주소는 `http://127.0.0.1:8000`, API 문서는 `http://127.0.0.1:8000/docs`입니다.

| API | 용도 |
|---|---|
| `GET /health` | AI 서버 시작 여부 확인 |
| `POST /chat/reply/stream` | 앱에서 사용하는 스트리밍 챗봇 답변과 감정 분석 |
| `POST /chat/reply` | 한 번에 받는 챗봇 답변과 감정 분석 |
| `POST /emotion/analyze` | 감정만 분석하는 별도 API. 현재 앱 채팅 흐름에서는 사용하지 않음 |
| `POST /chat/summarize` | 종료된 대화의 요약과 감정 변화 계산 |
| `POST /stt` | WAV 음성 인식 |

서버 시작 후 브라우저에서 `/health` 또는 `/docs`를 열어 확인할 수 있습니다. 감정 분석만 확인하려면 PowerShell에서 다음을 실행합니다.

```powershell
Invoke-RestMethod -Uri 'http://127.0.0.1:8000/emotion/analyze' -Method Post -ContentType 'application/json' -Body '{"text":"오늘은 마음이 편안해요"}'
```

챗봇 응답의 `emotion_analysis`에는 주요 감정(`major_emotions`), 감정별 확률(`probabilities`), 각성도(`arousal_score`), 수면 준비 안정도(`sleep_stability_score`) 등이 포함됩니다. v6.2와 v6의 학습 라벨 순서는 **기쁨, 당황, 분노, 불안, 상처, 슬픔, 중립**입니다. v5는 같은 순서에서 중립을 제외한 6개 라벨을 사용합니다.

## 연결 설정과 문제 확인

- 프론트엔드는 `VITE_CHAT_URL`이 있으면 그 주소로 챗봇을 호출합니다. 없으면 `VITE_API_URL`의 호스트와 8000번 포트를 사용합니다. 별도 감정 API 주소는 `VITE_EMOTION_URL`로 지정할 수 있습니다.
- Spring 백엔드의 대화 요약용 AI 서버 주소는 `onbam.ai.base-url`이며 기본값은 `http://127.0.0.1:8000`입니다. 앱에서 서버를 직접 호출하므로 실기기에서는 `localhost`가 개발 PC가 아닌 **기기 자신**을 가리킨다는 점을 확인해야 합니다.
- 서버가 시작되지 않으면 모델 폴더 경로와 네 필수 파일, Python 패키지, 시작 로그를 차례로 확인합니다. `EMOTION_MODEL_PATH`는 압축 파일이 아니라 압축을 푼 모델 **폴더**를 가리켜야 합니다.
- `/health`는 정상인데 채팅만 실패하면 `GEMINI_API_KEY`, Gemini 요청 오류, 앱의 `VITE_CHAT_URL`을 확인합니다. 첫 음성 요청만 오래 걸리면 STT 모델 다운로드·초기화 로그를 확인합니다.

감정 모델 파일 준비에 관한 간단한 안내는 [EMOTION_MODEL.md](EMOTION_MODEL.md)에, 시스템 간 요청 및 저장 필드 상세는 [API_SPEC.md](../docs/API_SPEC.md)에 있습니다.
