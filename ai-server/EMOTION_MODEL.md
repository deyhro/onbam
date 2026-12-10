# 감정분류 모델 실행

v6.2 모델 파일을 `ai-server/.models/saved_balanced_model_v6.2/`에 둡니다. `config.json`, `model.safetensors`, `tokenizer.json`, `tokenizer_config.json`이 같은 폴더에 있어야 합니다. v6.2 가중치가 없으면 `saved_balanced_model_v6`, `saved_model_v5_final` 순으로 사용합니다. 모델 파일은 크기가 커서 Git에 포함하지 않습니다.

기본 위치 대신 다른 폴더를 사용하려면 AI 서버 실행 전에 `EMOTION_MODEL_PATH` 환경 변수에 해당 폴더의 절대 경로를 지정합니다.

`pip install -r requirements.txt` 후 AI 서버를 실행하고 다음 요청으로 확인할 수 있습니다.

```http
POST /emotion/analyze
Content-Type: application/json

{"text":"오늘은 즐거우면서도 내일이 걱정돼요"}
```

응답에는 범주별 확률, 주요 감정, 감정 강도, 각성도 점수와 상태, 챗봇에 전달할 안내 문구가 들어갑니다. v6.2의 학습 라벨 순서는 `기쁨, 당황, 분노, 불안, 상처, 슬픔, 중립`이며, API는 `중립`을 `중립/일상`으로 반환합니다.
