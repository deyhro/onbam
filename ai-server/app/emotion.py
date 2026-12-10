"""Inference for the local KoELECTRA emotion models."""

from functools import lru_cache
from pathlib import Path
import os
import re
from threading import Lock

from fastapi import APIRouter, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

router = APIRouter(prefix="/emotion", tags=["emotion"])

# The checkpoint stores LABEL_0..LABEL_5, so preserve the notebook's training order.
EMOTIONS = ("기쁨", "당황", "분노", "불안", "상처", "슬픔")
V6_EMOTIONS = (*EMOTIONS, "중립/일상")
MODEL_DIRECTORY = Path(__file__).resolve().parents[1] / ".models"
V62_MODEL_PATH = MODEL_DIRECTORY / "saved_balanced_model_v6.2"
V6_MODEL_PATH = MODEL_DIRECTORY / "saved_balanced_model_v6"
DEFAULT_MODEL_PATH = next(
    (path for path in (V62_MODEL_PATH, V6_MODEL_PATH) if (path / "model.safetensors").is_file()),
    MODEL_DIRECTORY / "saved_model_v5_final",
)
_inference_lock = Lock()
_SPLIT_PATTERN = re.compile(r"면서도|지만|는데|건만|다가|고 |그리고|하지만|한편으로는|,")
_FOOD_ENJOYMENT = re.compile(
    r"맛있(?:는|었|어|다|게)|맛이 좋|(?:제일|가장|정말|진짜)\s*좋아하는"
)
_EATING_EXPERIENCE = re.compile(r"먹었|먹어서|먹으니|먹고 나서|먹어 봤|마셨|마셔서")
_CONFLICTING_EMOTION = re.compile(
    r"당황|놀랐|놀라|황당|어이없|민망|불안|걱정|속상|슬프|슬펐|짜증|분노|화가|무서|"
    r"쓰러|토했|체했|아팠|아프|사고|실망|맛없|싫었|후회|갑자기|"
    r"아니[야었라지]|아닌|않[아았]|안\s*(?:좋|먹)|못\s*먹"
)

AROUSAL_WORDS = ("심장이 뛰", "잠이 안", "설레", "신나", "흥분", "미치겠", "죽겠", "화가 치밀", "짜증", "떨리", "긴장", "대박", "!")
RELAX_WORDS = ("편안", "차분", "포근", "소소하", "은은하", "잔잔하", "다행", "마음이 놓이", "뿌듯", "무사히", "안도")
FATIGUE_WORDS = ("졸립", "졸려", "피곤", "지쳐", "지쳤", "눈이 감기", "자고 싶", "누우니", "쉬고 싶")
BOOSTERS = ("너무", "진짜", "엄청", "완전", "무척", "굉장히", "도저히", "매우", "정말")
DAMPENERS = ("조금", "살짝", "약간", "좀", "그나마")
BASE_AROUSAL = {"분노": 80, "불안": 75, "당황": 70, "상처": 55, "기쁨": 50, "슬픔": 40, "중립/일상": 25}


class EmotionRequest(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


@lru_cache(maxsize=1)
def get_model():
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    model_path = Path(os.getenv("EMOTION_MODEL_PATH", str(DEFAULT_MODEL_PATH)))
    if not (model_path / "model.safetensors").is_file():
        raise FileNotFoundError(f"Emotion model is missing: {model_path}")
    tokenizer = AutoTokenizer.from_pretrained(model_path, local_files_only=True)
    model = AutoModelForSequenceClassification.from_pretrained(model_path, local_files_only=True)
    labels = tuple(model.config.id2label.values())
    ordered_labels = tuple(model.config.id2label[i] for i in range(len(labels)))
    if len(labels) != len(EMOTIONS) and (
        ordered_labels != (*EMOTIONS, "중립")
        or model.config.problem_type != "single_label_classification"
    ):
        raise ValueError("Unexpected emotion model labels or classification type")
    model.eval()
    model.to("cpu")
    return tokenizer, model, torch


def select_v6_emotion(text: str, probabilities: dict[str, float]) -> str:
    top_emotion = max(probabilities, key=probabilities.__getitem__)
    # Colloquial meal descriptions can trigger a weak embarrassment prediction.
    if (
        top_emotion == "당황"
        and probabilities[top_emotion] < 0.4
        and _FOOD_ENJOYMENT.search(text)
        and _EATING_EXPERIENCE.search(text)
        and not _CONFLICTING_EMOTION.search(text)
    ):
        return "기쁨"
    return top_emotion


def classify(text: str) -> dict:
    tokenizer, model, torch = get_model()
    use_v6 = model.config.num_labels == len(V6_EMOTIONS)
    clauses = [text] if use_v6 else list(dict.fromkeys(
        [text] + [part.strip() for part in _SPLIT_PATTERN.split(text, maxsplit=12) if len(part.strip()) > 1]
    ))

    with _inference_lock, torch.inference_mode():
        encoded = tokenizer(clauses, return_tensors="pt", padding=True, truncation=True, max_length=128)
        outputs = model(**encoded)
        scores = outputs.logits.softmax(dim=-1) if use_v6 else outputs.logits.sigmoid()
        max_probs = scores.max(dim=0).values.tolist()

    probabilities = dict(zip(V6_EMOTIONS if use_v6 else EMOTIONS, max_probs))
    major = [select_v6_emotion(text, probabilities)] if use_v6 else [
        emotion for emotion, prob in probabilities.items() if prob >= 0.5
    ]
    if not major:
        top = max(probabilities, key=probabilities.get)
        major = [top] if probabilities[top] >= 0.35 else ["중립/일상"]

    arousal_count = sum(word in text for word in AROUSAL_WORDS)
    relax_count = sum(word in text for word in RELAX_WORDS)
    booster = any(word in text for word in BOOSTERS)
    dampener = any(word in text for word in DAMPENERS)
    fatigue = any(word in text for word in FATIGUE_WORDS)
    delta = (arousal_count - relax_count) * 15
    multiplier = 1.3 if booster and not dampener else 0.7 if dampener and not booster else 1.0
    details = []
    scores = []
    for emotion in major:
        probability = probabilities.get(emotion, 0.3)
        intensity = (probability * 100 + arousal_count * 10) * (1.15 if booster else 0.85 if dampener else 1)
        if fatigue and emotion in ("슬픔", "분노") and probability < 0.65:
            label = "약한 감정 (단순 피로/졸음 동반)"
        elif intensity >= 85:
            label = "큰(강한) 감정"
        elif intensity >= 60:
            label = "보통 크기의 감정"
        else:
            label = "작은(차분한) 감정"
        details.append(f"{emotion}({label})")
        weighted_base = BASE_AROUSAL.get(emotion, 30) * (0.5 + 0.5 * probability)
        score = weighted_base + delta * multiplier if delta < 0 else (weighted_base + delta) * multiplier
        if fatigue and probability < 0.65:
            score -= 20
        scores.append(max(5, min(100, round(score))))

    score = max(scores, default=25)
    has_joy = "기쁨" in major
    has_negative = any(emotion in {"분노", "불안", "당황", "슬픔", "상처"} for emotion in major)
    if fatigue and max(probabilities.values()) < 0.65:
        state = "저각성 피로/수면 요구 구간"
        guide = "긴 대화를 생략하고 편안한 휴식 모드로 안내할 것."
    elif has_joy and has_negative:
        state = "복합 각성 구간"
        guide = "기쁨에 공감하고 부정적 감정을 부드럽게 진정시킬 것."
    elif has_joy and score >= 60:
        state = "고각성 긍정"
        guide = "축하하되 들뜬 기분이 차분해지도록 도울 것."
    elif has_joy:
        state = "저각성 긍정"
        guide = "평온함을 유지하며 짧고 따뜻하게 인사할 것."
    elif use_v6 and "중립/일상" in major:
        state = "중립 일상 대화 구간"
        guide = "문맥에 맞춰 자연스럽게 대화를 이어갈 것."
    elif score >= 60:
        state = "고각성 부정"
        guide = "질문이나 해결책보다 차분한 공감과 안도감을 제공할 것."
    elif score >= 40:
        state = "중각성 부정"
        guide = "다정하게 위로하고 편안한 휴식으로 안내할 것."
    else:
        state = "저각성 부정/안정"
        guide = "짧고 차분하게 위로하고 휴식으로 안내할 것."

    return {
        "probabilities": probabilities,
        "emotions": major,
        "emotion_intensity": details,
        "arousal_score": score,
        "arousal_state": state,
        "llm_guide": guide,
    }


@router.post("/analyze")
async def analyze_emotion(request: EmotionRequest) -> dict:
    text = request.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail="Text must not be blank")
    try:
        return await run_in_threadpool(classify, text)
    except (FileNotFoundError, ImportError) as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
