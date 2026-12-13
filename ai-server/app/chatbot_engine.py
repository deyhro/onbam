"""Emotion analysis, reply, and summary logic from the ONBAM chatbot prototype.

Source: ONBAM chatbot prototype notebook (EmotionAnalyzer v5.3.3,
OnbamChatbot v2.5.3). Colab setup and embedded API credentials are omitted.
"""

import json
import os
import re
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

import torch
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

from app.emotion import (
    DEFAULT_MODEL_PATH,
    EMOTIONS,
    V6_EMOTIONS,
    MultilabelEmotionModel,
    _inference_lock,
    get_model,
    rule_probabilities,
    select_v6_emotion,
)

MODEL_PATH = str(DEFAULT_MODEL_PATH)

class EmotionAnalyzer:
    """
    KoELECTRA v5 기반 복합 감정·각성도·수면 준비 안정도 통합 추론기 (v5.3.1)
    - 수면 준비 안정도(sleep_stability_score): S = 100 - (0.85 * Arousal + 0.15 * V_neg)
    - 수면 거부 감지 및 중각성 부정 라벨 세분화
    """

    NO_SIGNAL_THRESHOLD = 0.58

    NO_SIGNAL_EMBARRASSMENT_THRESHOLD = 0.68
    PAIN_JOY_THRESHOLD = 0.5
    PHYSICAL_PAIN_PATTERN = re.compile(
        r"아프(?:다|네|지만|고|더라|기|니까)|아파(?:요|서|도)?|아픈|아픔|"
        r"다치(?:다|고|거나|면)|다쳤|까졌|삐었|골절|타박상|통증"
    )
    RESOLVED_PAIN_PATTERN = re.compile(
        r"(?:안|별로\s*안)\s*아(?:파(?:요|서|도)?|프(?:다|네|고|지만))|"
        r"아프지\s*않\w*|안\s*다쳤\w*|다치지\s*않\w*|"
        r"통증(?:이|은|도)?\s*(?:없|사라졌|가라앉았)\w*"
    )
    EXPLICIT_JOY_PATTERN = re.compile(
        r"(?<!안 )기뻐|기분이?\s*(?:좋아|좋았)|(?<!안 )행복해|(?<!안 )신나(?:서|요|네|게|!|$)"
    )

    EMOTION_NEGATION_PATTERN = re.compile(
        r"(?:화난|화나|화내|짜증난|짜증나|불안한|불안해|우울한|우울해|슬픈|슬퍼|당황한|당황스러|기분\s*나쁜|열받|서운한|속상한)\S*"
        r"\s*(?:건|게|거|것은|것이)?\s*(?:아니[고라야]?|아냐|아닌데?)"
    )

    WAKE_UP_PATTERNS = [
        r"잠이?\s*(?:다|확|완전히|완전|너무)?\s*[깼깻]",
        r"잠이?\s*(?:다|확)?\s*달아",
        r"말똥말똥",
        r"정신이?\s*(?:말똥|또렷|번쩍)",
    ]

    EMOTIONS = EMOTIONS
    NEGATIVE_EMOTIONS = ["당황", "분노", "불안", "상처", "슬픔"]
    SPLIT_PATTERN = r"면서도|지만|는데|건만|다가|고 |그리고|하지만|한편으로는|,"

    AROUSAL_WEIGHT = 0.85
    NEG_VALENCE_WEIGHT = 0.15

    HAS_MEANINGFUL_TEXT = re.compile(r"[가-힣]|[a-zA-Z]{2,}")
    CRYING_NON_VERBAL_PATTERN = re.compile(r"[ㅠㅜ]+")

    META_RECALL_PATTERNS = [
        r"(?:기억해|기억나|기억하고\s*있)\??$",
        r"내가\s*아까\s*.*\s*(?:기억|말했|얘기했)",
        r"(?:아까|전에|어제|방금)\s*.*(?:뭐더라|뭐였더라|였더라|었더라|엇더라|았더라|앗더라|랬더라|했더라|햇더라)\??$",
        r"하지\s*않은\s*(?:이야기|얘기|말)",
    ]

    # [v5.3.1] 명시적 수면 거부·투정 표현 (수면 안정 카운트 오적립 방지)
    SLEEP_REFUSAL_PATTERNS = [
        r"자고\s*싶지\s*않",
        r"잠들고\s*싶지\s*않",
        r"쉬고\s*싶지\s*않",
        r"안\s*잘\s*(?:거|래|게|꺼)",
        r"안\s*잔다",
        r"안\s*자[고려]",
        r"자기\s*싫",
        r"잠\s*안\s*자",
    ]

    FATIGUE_IDIOM_PATTERN = re.compile(
        r"(피곤|졸려|졸립|졸리|지쳐|지쳤|나른|눈이\s*감겨)\S*\s*죽[겠겟]\S*"
    )

    PSAS_AROUSAL_WORDS = [
        "심장이 뛰", "잠이 안", "잠 안", "설레", "신나", "흥분",
        "미치겠", "미치겟", "죽겠", "죽겟", "화가 치밀", "화가 나", "화나", "짜증",
        "떨리", "긴장", "대박", "열받", "빡치", "어떡하지", "어쩌지", "!"
    ]

    DISTRESS_SIGNALS = [
        "힘들", "힘드", "버겁", "버거", "괴롭", "우울", "무기력",
        "눈물", "울고 싶", "흑흑", "엉엉", "무능", "답답", "막막", "서럽", "억울",
        "불안", "무섭", "두렵", "지옥", "망쳤", "망했", "실수", "실패",
        "지적", "혼났", "혼나", "무시", "비난", "싸웠", "다퉜", "헤어졌",
        "탈락", "떨어졌", "후회", "죄책감", "스트레스", "걱정", "초조",
        "아무것도 하기 싫", "감정도 느껴지지", "공허", "외롭", "속상", "수치", "서운"
    ]

    PSAS_RELAX_WORDS = [
        "편안", "편해졌", "편해지", "차분", "포근", "소소하", "은은하",
        "잔잔하", "다행", "마음이 놓", "마음이 풀", "풀렸", "뿌듯",
        "무사히", "안도", "위로", "고마워", "고맙", "감사", "후련",
        "홀가분", "가벼워", "괜찮아졌", "진정", "안심", "좋아졌",
        "내려놓고 싶", "내려놓", "힘도 조금씩 빠지", "힘이 빠지",
        "배운 것", "배운 점", "배웠", "성장", "얻은 것"
    ]

    RELAX_NEGATION_PATTERNS = [
        "위로가 안", "위로 안", "편안하지 않", "안 편안", "편하지 않",
        "안 괜찮", "괜찮지 않", "진정이 안", "진정 안", "안 놓이",
        "다행이 아니", "안 풀", "풀리지 않"
    ]

    FATIGUE_SLEEP_SIGNALS = [
        "졸립", "졸려", "졸리", "피곤", "지쳐", "지쳤",
        "눈이 감기", "자고 싶", "잠이 오", "잠 올", "누우니", "쉬고 싶", "나른"
    ]

    VADER_BOOSTERS = ["너무", "진짜", "엄청", "완전", "무척", "굉장히", "도저히", "매우", "정말"]
    VADER_DAMPENERS = ["조금", "살짝", "약간", "좀", "그나마"]

    BASE_AROUSAL_MAP = {
        "분노": 80, "불안": 75, "당황": 70,
        "상처": 58, "기쁨": 50, "슬픔": 48,
        "피로/졸음": 25, "평온/안정": 15, "중립/일상": 35,
    }
    CALM_JOY_BASE_AROUSAL = 25

    def __init__(self, model_path: str = MODEL_PATH):
        # ?? FastAPI ?? API? ????????? ?????.
        self.model_path = Path(os.getenv("EMOTION_MODEL_PATH", model_path))
        self.device = torch.device("cpu")
        self.tokenizer, self.model, _ = get_model()

    @classmethod
    def compute_sleep_stability_score(cls, arousal_score: int, negative_valence: float) -> int:
        raw = 100.0 - (cls.AROUSAL_WEIGHT * float(arousal_score) + cls.NEG_VALENCE_WEIGHT * float(negative_valence))
        return max(0, min(100, int(round(raw))))

    def _split_clauses(self, text: str) -> List[str]:
        raw_clauses = re.split(self.SPLIT_PATTERN, text)
        valid_clauses = [text]
        for clause in raw_clauses:
            clause = clause.strip()
            if len(clause) > 1:
                valid_clauses.append(clause)
        return list(dict.fromkeys(valid_clauses))

    @classmethod
    def _build_neutral_result(
        cls,
        text: str,
        is_non_verbal: bool = False,
        is_meta: bool = False,
        is_sleep_refusal: bool = False,
    ) -> Dict[str, Any]:
        if is_non_verbal:
            major = ["판별 보류"]
            summary = ["판별 보류(비언어/기호 입력)"]
            arousal_score = 35
            state = "감정 판별 보류 [비언어 입력] (각성 35)"
            guide = "감정을 단정하기 어려운 비언어 입력이므로 임의로 상황을 추측하지 말고 가볍게 반응할 것."
        elif is_sleep_refusal:
            major = ["중립/일상"]
            summary = ["중립/일상(수면 거부·장난)"]
            arousal_score = 50
            state = "일상/장난 대화 구간 [수면 거부] (각성 50)"
            guide = "장난스럽게 안 자겠다고 투정 부리는 상황이므로 훈수 두지 말고 유쾌하게 받아칠 것."
        else:
            major = ["중립/일상"]
            summary = ["중립/일상(일상/중립)"]
            arousal_score = 35
            state = "중립 일상 대화 구간 (각성 35)"
            guide = "특별한 감정 자극이 없는 일상/확인 발화이므로 맥락에 맞춰 자연스럽게 응답할 것."

        neg_valence = 0.0
        stability_score = cls.compute_sleep_stability_score(arousal_score, neg_valence)

        return {
            "text": text,
            "probabilities": {emo: 0.0 for emo in cls.EMOTIONS},
            "major_emotions": major,
            "emotion_intensity_summary": summary,
            "arousal_score": arousal_score,
            "negative_arousal_score": 0,
            "negative_valence": neg_valence,
            "sleep_stability_score": stability_score,
            "arousal_level": "LOW",
            "arousal_state": state,
            "sleep_fit": "NEUTRAL_CHAT",
            "llm_guide": guide,
            "is_fatigue": False,
            "is_relief": False,
            "is_non_verbal": is_non_verbal,
            "is_crying_non_verbal": False,
            "is_meta": is_meta,
            "is_sleep_refusal": is_sleep_refusal,
            "is_wake_up": False,
            "is_crisis": False,
        }

    @classmethod
    def _build_crying_result(cls, text: str) -> Dict[str, Any]:
        probs = {emo: 0.0 for emo in cls.EMOTIONS}
        probs["슬픔"] = 0.75
        arousal_score = 48
        neg_valence = 75.0
        stability_score = cls.compute_sleep_stability_score(arousal_score, neg_valence)

        return {
            "text": text,
            "probabilities": probs,
            "major_emotions": ["슬픔"],
            "emotion_intensity_summary": ["슬픔(비언어적 울음 표현)"],
            "arousal_score": arousal_score,
            "negative_arousal_score": arousal_score,
            "negative_valence": neg_valence,
            "sleep_stability_score": stability_score,
            "arousal_level": "MEDIUM",
            "arousal_state": f"중각성 부정 [우울/속상함] (각성 {arousal_score})",
            "sleep_fit": "SLEEP_DISRUPTIVE",
            "llm_guide": "말 없이 울음 표현만 남겼으므로 해결책 제안·원인 추측을 멈추고 다정하게 곁을 지켜줄 것.",
            "is_fatigue": False,
            "is_relief": False,
            "is_non_verbal": False,
            "is_crying_non_verbal": True,
            "is_meta": False,
            "is_sleep_refusal": False,
            "is_wake_up": False,
            "is_crisis": False,
        }

    @classmethod
    def _build_wake_up_result(cls, text: str) -> Dict[str, Any]:
        """[v5.3.3] 잠 깸·각성 회복 발화 -> 안정도 53점 / SLEEP_DISRUPTIVE"""
        arousal_score = 55
        neg_valence = 0.0
        stability_score = cls.compute_sleep_stability_score(arousal_score, neg_valence)

        return {
            "text": text,
            "probabilities": {emo: 0.0 for emo in cls.EMOTIONS},
            "major_emotions": ["각성/잠 깸"],
            "emotion_intensity_summary": ["각성/잠 깸(수면 각성)"],
            "arousal_score": arousal_score,
            "negative_arousal_score": 0,
            "negative_valence": neg_valence,
            "sleep_stability_score": stability_score,
            "arousal_level": "MEDIUM",
            "arousal_state": f"중각성 상태 [잠 깸/입면 지연] (각성 {arousal_score})",
            "sleep_fit": "SLEEP_DISRUPTIVE",
            "llm_guide": "잠이 달아나 각성된 상태이므로 뜬금없는 잡학이나 조기 취침 유도 없이 자연스럽게 대화를 이어갈 것.",
            "is_fatigue": False,
            "is_relief": False,
            "is_non_verbal": False,
            "is_crying_non_verbal": False,
            "is_meta": False,
            "is_sleep_refusal": False,
            "is_wake_up": True,
            "is_crisis": False,
        }


    def analyze(self, text: str, threshold: float = 0.5) -> Dict[str, Any]:
        cleaned_text = text.strip()
        if not cleaned_text:
            raise ValueError("분석할 텍스트가 비어 있습니다.")

        matched = rule_probabilities(cleaned_text)
        if matched is not None and not isinstance(self.model, MultilabelEmotionModel):
            matched = None

        if not self.HAS_MEANINGFUL_TEXT.search(cleaned_text):
            if self.CRYING_NON_VERBAL_PATTERN.search(cleaned_text):
                return self._build_crying_result(cleaned_text)
            return self._build_neutral_result(cleaned_text, is_non_verbal=True)

        if matched is None and any(re.search(p, cleaned_text) for p in self.META_RECALL_PATTERNS):
            return self._build_neutral_result(cleaned_text, is_meta=True)

        has_emotion_negation = bool(self.EMOTION_NEGATION_PATTERN.search(cleaned_text))
        eval_text = self.EMOTION_NEGATION_PATTERN.sub("", cleaned_text).strip() if has_emotion_negation else cleaned_text

        is_fatigue_idiom = bool(self.FATIGUE_IDIOM_PATTERN.search(eval_text))
        arousal_check_text = self.FATIGUE_IDIOM_PATTERN.sub("", eval_text)
        arousal_word_count = sum(1 for w in self.PSAS_AROUSAL_WORDS if w in arousal_check_text)

        has_relax_negation = any(p in eval_text for p in self.RELAX_NEGATION_PATTERNS)
        relax_word_count = 0 if has_relax_negation else sum(1 for w in self.PSAS_RELAX_WORDS if w in eval_text)
        distress_word_count = sum(1 for w in self.DISTRESS_SIGNALS if w in eval_text)
        if has_relax_negation:
            distress_word_count += 1

        is_fatigue = any(w in eval_text for w in self.FATIGUE_SLEEP_SIGNALS)
        is_sleep_refusal = any(re.search(p, cleaned_text) for p in self.SLEEP_REFUSAL_PATTERNS)
        is_wake_up = any(re.search(p, eval_text) for p in self.WAKE_UP_PATTERNS)

        # [v5.3.3] 순수 잠 깸 발화("아니 잠이 다 깻어") -> 각성/잠 깸(53점, SLEEP_DISRUPTIVE)
        if matched is None and is_wake_up and arousal_word_count == 0 and distress_word_count == 0:
            return self._build_wake_up_result(cleaned_text)
        if is_wake_up:
            arousal_word_count += 1

        if matched is None and is_sleep_refusal and arousal_word_count == 0 and distress_word_count == 0:
            return self._build_neutral_result(cleaned_text, is_sleep_refusal=True)

        use_multilabel_thresholds = isinstance(self.model, MultilabelEmotionModel)
        use_v6 = not use_multilabel_thresholds and self.model.config.num_labels == len(V6_EMOTIONS)
        if matched is not None:
            max_probs = matched
        elif use_multilabel_thresholds:
            max_probs = self.model.probabilities(cleaned_text)
        else:
            target_for_model = eval_text if len(eval_text) >= 2 else cleaned_text
            valid_clauses = [cleaned_text] if use_v6 else self._split_clauses(target_for_model)
            max_probs = dict.fromkeys(V6_EMOTIONS if use_v6 else self.EMOTIONS, 0.0)
            with _inference_lock, torch.inference_mode():
                for clause in valid_clauses:
                    encoding = self.tokenizer(
                        clause, return_tensors="pt", padding=True, truncation=True, max_length=128
                    )
                    outputs = self.model(
                        encoding["input_ids"].to(self.device),
                        attention_mask=encoding["attention_mask"].to(self.device),
                    )
                    scores = outputs.logits.softmax(dim=-1) if use_v6 else outputs.logits.sigmoid()
                    for emo, prob in zip(max_probs, scores[0].tolist()):
                        if float(prob) > max_probs[emo]:
                            max_probs[emo] = float(prob)

        has_booster = any(w in eval_text for w in self.VADER_BOOSTERS)
        has_dampener = any(w in eval_text for w in self.VADER_DAMPENERS)

        delta_w = int((arousal_word_count * 15) - (relax_word_count * 15))
        m_adv = 1.3 if (has_booster and not has_dampener) else (0.7 if (has_dampener and not has_booster) else 1.0)

        max_neg_prob = max(max_probs[e] for e in self.NEGATIVE_EMOTIONS)
        joy_prob = max_probs["기쁨"]

        no_active_distress = (arousal_word_count == 0 and distress_word_count == 0 and not is_sleep_refusal)
        no_lexical_signal = (no_active_distress and relax_word_count == 0 and not is_fatigue)

        is_calm_closing = bool(no_active_distress and relax_word_count > 0 and is_fatigue and max_neg_prob < 0.95)
        is_clear_relief = bool(no_active_distress and relax_word_count > 0 and max_neg_prob < 0.88)
        is_clear_fatigue_sleep = bool(
            no_active_distress and (is_fatigue_idiom or (is_fatigue and max_neg_prob < 0.75))
        )

        if matched is not None:
            major_emotions = self.model.select(matched)
        elif is_calm_closing or (is_clear_fatigue_sleep and relax_word_count > 0):
            major_emotions = ["평온/안정"]
        elif is_clear_fatigue_sleep:
            major_emotions = ["피로/졸음"]
        elif is_clear_relief:
            major_emotions = ["기쁨"] if joy_prob >= 0.48 else ["평온/안정"]
        elif use_multilabel_thresholds:
            major_emotions = self.model.select(max_probs)
        elif use_v6:
            major_emotions = [select_v6_emotion(cleaned_text, max_probs)]
        elif no_lexical_signal:
            major_emotions = [
                emo for emo, prob in max_probs.items()
                if prob >= (self.NO_SIGNAL_EMBARRASSMENT_THRESHOLD if emo == "당황" else self.NO_SIGNAL_THRESHOLD)
            ]
            if not major_emotions:
                major_emotions = [max(max_probs, key=max_probs.get)]
        else:
            major_emotions = [emo for emo, prob in max_probs.items() if prob >= threshold]
            if not major_emotions:
                top_emo = max(max_probs, key=max_probs.get)
                if max_probs[top_emo] >= 0.35:
                    major_emotions = [top_emo]
                elif arousal_word_count > 0 or distress_word_count > 0:
                    major_emotions = ["불안"] if arousal_word_count > 0 else ["슬픔"]
                else:
                    major_emotions = [top_emo]

        suppress_pain_joy = (
            use_v6
            and major_emotions == ["기쁨"]
            and joy_prob < self.PAIN_JOY_THRESHOLD
            and bool(self.PHYSICAL_PAIN_PATTERN.search(self.RESOLVED_PAIN_PATTERN.sub("", cleaned_text)))
            and not self.EXPLICIT_JOY_PATTERN.search(cleaned_text)
        )
        if suppress_pain_joy:
            major_emotions = ["중립/일상"]

        emotion_details, arousal_scores = [], {}
        for emo in major_emotions:
            prob = max_probs.get(emo, 0.35 if emo in ("평온/안정", "피로/졸음") else 0.45)
            base_b = self.BASE_AROUSAL_MAP.get(emo, 35)
            if emo == "기쁨" and no_active_distress:
                base_b = self.CALM_JOY_BASE_AROUSAL

            raw_intensity = (prob * 100) + (arousal_word_count * 10) + (distress_word_count * 8)
            if has_booster:
                raw_intensity *= 1.15
            elif has_dampener:
                raw_intensity *= 0.85

            if emo == "평온/안정":
                intensity_label = "차분한 이완/안도"
            elif emo == "피로/졸음":
                intensity_label = "신체 피로/졸음"
            elif emo == "중립/일상":
                intensity_label = "일상/중립"
            elif (is_clear_fatigue_sleep or is_calm_closing) and emo in ["슬픔", "분노", "불안"]:
                intensity_label = "약한 감정 (단순 피로/졸음 동반)"
            elif raw_intensity >= 85:
                intensity_label = "큰(강한) 감정"
            elif raw_intensity >= 60:
                intensity_label = "보통 크기의 감정"
            else:
                intensity_label = "작은(차분한) 감정"

            emotion_details.append(f"{emo}({intensity_label})")

            # [v5.3.3] 중립/일상은 기준 각성도 35(안정도 70)로 일관 유지
            if emo == "중립/일상":
                emo_arousal = 35.0
            else:
                weighted_base = base_b * (0.5 + 0.5 * prob)
                emo_arousal = (weighted_base + (delta_w * m_adv)) if delta_w < 0 else ((weighted_base + delta_w) * m_adv)
                if (is_clear_fatigue_sleep or is_calm_closing) and emo not in ("평온/안정", "피로/졸음"):
                    emo_arousal -= 20

                if intensity_label.startswith(("작은", "약한")) and arousal_word_count == 0 and distress_word_count == 0:
                    emo_arousal = min(emo_arousal, 54)

                if emo in self.NEGATIVE_EMOTIONS and not (is_clear_fatigue_sleep or is_calm_closing or is_clear_relief):
                    if distress_word_count > 0 or arousal_word_count > 0 or intensity_label.startswith(("큰", "보통")):
                        emo_arousal = max(emo_arousal, 48 if arousal_word_count == 0 else 60)

            arousal_scores[emo] = max(5, min(100, int(round(emo_arousal))))

        final_arousal_score = max(arousal_scores.values(), default=35)
        negative_arousal_score = max(
            (score for emo, score in arousal_scores.items() if emo in self.NEGATIVE_EMOTIONS),
            default=0,
        )

        high_neg_set = {"분노", "불안", "당황"}
        low_neg_set = {"슬픔", "상처"}
        has_joy = "기쁨" in major_emotions
        has_calm = "평온/안정" in major_emotions
        has_neutral = "중립/일상" in major_emotions
        has_neg = any(emo in (high_neg_set | low_neg_set) for emo in major_emotions)

        if has_neg and not (is_calm_closing or is_clear_fatigue_sleep or is_clear_relief):
            effective_neg_prob = max(max_neg_prob, 0.45)
            negative_valence = round(effective_neg_prob * 100.0, 1)
        else:
            negative_valence = 0.0

        sleep_stability_score = self.compute_sleep_stability_score(final_arousal_score, negative_valence)

        if suppress_pain_joy:
            arousal_level = "LOW"
            arousal_state = f"신체 통증 표현 (각성 {final_arousal_score})"
            sleep_fit = "NEUTRAL_CHAT"
            llm_guide = "몸이 아프다는 말에 짧고 따뜻하게 공감하고, 사용자의 감정이나 부상 정도를 단정하지 말 것."
        elif is_calm_closing or is_clear_fatigue_sleep:
            arousal_level = "LOW"
            arousal_state = f"저각성 피로/수면 요구 구간 (각성 {final_arousal_score})"
            sleep_fit = "SLEEP_HELPFUL"
            llm_guide = "신체적 피로가 크거나 휴식 준비가 된 상태이므로 따뜻하게 공감한 뒤 편안히 쉬도록 이끌 것."
        elif has_calm or (is_clear_relief and not has_neg):
            arousal_level = "LOW"
            arousal_state = f"저각성 안정 [위로/평온] (각성 {final_arousal_score})"
            sleep_fit = "SLEEP_HELPFUL"
            llm_guide = "마음이 편안해지거나 긍정적으로 정리된 안정 상태이므로 이 평온함을 유지할 것."
        elif has_joy and has_neg:
            arousal_level = "HIGH" if final_arousal_score >= 60 else "MEDIUM"
            arousal_state = f"복합 각성 구간 (각성 {final_arousal_score})"
            sleep_fit = "SLEEP_DISRUPTIVE"
            llm_guide = "기쁨에는 공감하되 함께 남아 있는 불안·걱정을 부드럽게 가라앉혀 줄 것."
        elif has_joy:
            if final_arousal_score >= 60:
                arousal_level = "HIGH"
                arousal_state = f"고각성 긍정 [들뜸/흥분] (각성 {final_arousal_score})"
                sleep_fit = "SLEEP_DISRUPTIVE"
                llm_guide = "기쁜 일로 뇌가 들떠 잠들기 어려울 수 있으므로 함께 기뻐하되 차분하게 가라앉도록 유도할 것."
            else:
                arousal_level = "LOW"
                arousal_state = f"저각성 긍정 [차분한 평온] (각성 {final_arousal_score})"
                sleep_fit = "NEUTRAL_CHAT" if is_sleep_refusal else "SLEEP_HELPFUL"
                llm_guide = "수면에 좋은 잔잔한 기쁨 상태이므로 편안한 분위기를 유지할 것."
        elif has_neutral and not has_neg:
            arousal_level = "LOW"
            arousal_state = f"중립 일상 대화 구간 (각성 {final_arousal_score})"
            sleep_fit = "NEUTRAL_CHAT"
            llm_guide = "특별한 감정 자극이 없는 일상 대화이므로 자연스럽게 티키타카할 것."
        elif final_arousal_score >= 60:
            arousal_level = "HIGH"
            arousal_state = f"고각성 부정 [강한 스트레스] (각성 {final_arousal_score})"
            sleep_fit = "SLEEP_DISRUPTIVE"
            llm_guide = "교감신경이 크게 흥분된 상태이므로 감정을 자극하지 말고 차분하게 수용하며 진정시킬 것."
        elif final_arousal_score >= 40:
            arousal_level = "MEDIUM"
            if any(e in major_emotions for e in ("슬픔", "상처")):
                med_label = "우울/속상함"
            elif any(e in major_emotions for e in ("당황", "불안")):
                med_label = "긴장/신경 쓰임"
            else:
                med_label = "짜증/불편함"
            arousal_state = f"중각성 부정 [{med_label}] (각성 {final_arousal_score})"
            sleep_fit = "SLEEP_DISRUPTIVE"
            llm_guide = "부정적 생각의 반추로 입면이 늦어질 수 있으므로 다정하게 공감하고 생각을 가볍게 정리할 것."
        else:
            arousal_level = "LOW"
            arousal_state = f"저각성 부정 [가벼운 감정] (각성 {final_arousal_score})"
            sleep_fit = "NEUTRAL_CHAT" if is_sleep_refusal else "SLEEP_HELPFUL"
            llm_guide = "각성도가 낮아 수면 진입이 가능한 상태이므로 짧고 차분하게 마음을 다독여 줄 것."

        return {
            "text": cleaned_text,
            "probabilities": {emo: round(prob, 4) for emo, prob in max_probs.items()},
            "major_emotions": major_emotions,
            "emotion_intensity_summary": emotion_details,
            "arousal_score": final_arousal_score,
            "negative_arousal_score": negative_arousal_score,
            "negative_valence": negative_valence,
            "sleep_stability_score": sleep_stability_score,
            "arousal_level": arousal_level,
            "arousal_state": arousal_state,
            "sleep_fit": sleep_fit,
            "llm_guide": llm_guide,
            "pain_joy_suppressed": suppress_pain_joy,
            "is_fatigue": is_fatigue,
            "is_relief": is_clear_relief or is_calm_closing,
            "is_non_verbal": False,
            "is_crying_non_verbal": False,
            "is_meta": False,
            "is_sleep_refusal": is_sleep_refusal,
            "is_wake_up": is_wake_up,
            "is_crisis": False,
        }


class SessionSummarySchema(BaseModel):
    summary: str = Field(description="사용자가 직접 말한 내용만 바탕으로 담백하고 따뜻하게 정리한 1~2문장 요약 (존댓말)")


class OnbamChatbot:
    FUN_STORY_REQUEST_PATTERN = re.compile(
        r"(재[밌밋]는|웃긴|신기한)\s*(얘기|이야기)|농담\s*(해|하나)"
    )
    """
    온밤(ONBAM) 통합 수면 유도 챗봇 엔진 (v2.5.1)
    - 수면 준비 안정도(0~100, 우상향) 기반 회복 리포트 산출
    - [v2.5.1] 일상·심심함·장난·수면 거부 대화 전용 분기 추가 -> 탄밤 '내일 할 일' 앵무새 루프 해제
    - 2단계 기억: 단기 기억(현재 세션 최근 20턴 원문) + 장기 기억(최근 30일 날짜별 요약)
    - 비언어 울음('ㅠㅠ', 'ㅜㅜ') / 비언어 도배('ㅋㅋㅋ', '…') 전용 대응 및 환각 차단
    - 위기 발화 감지 시 수면 준비 안정도 4점 고정 및 리포트 WORSENED 보호
    """

    DEFAULT_MODEL = "gemini-3.5-flash-lite"
    REST_STABILITY_THRESHOLD = 75
    REST_STABILITY_WINDOW = 3
    REST_REQUIRED_STABLE_TURNS = 2
    REST_CONVERSATION_CONTINUATION_PATTERN = re.compile(
        r"[?？]|(?:더|계속)\s*(?:얘기|이야기|대화)\s*(?:를\s*)?(?:하고\s*싶|하자|해\s*줘)|"
        r"(?:알려|설명해|말해|들어)\s*(?:줘|주세요)|"
        r"(?:어떡하지|어쩌지|어때(?:요)?|할까(?:요)?|있을까(?:요)?|"
        r"걱정돼(?:요)?|불안해(?:요)?|고민이\s*(?:있어|있어요|있는데))\s*[.!~…]*$"
    )
    MAX_LONG_TERM_DAYS = 30

    PERSONA_ALIAS = {
        "dan": "DANBAM", "단밤": "DANBAM", "DANBAM": "DANBAM",
        "tan": "TANBAM", "탄밤": "TANBAM", "TANBAM": "TANBAM",
        "kkul": "KKULBAM", "꿀밤": "KKULBAM", "KKULBAM": "KKULBAM",
        "byeol": "BYEOLBAM", "별밤": "BYEOLBAM", "BYEOLBAM": "BYEOLBAM",
    }

    SPEECH_STYLE_ALIAS = {
        "INFORMAL": "INFORMAL", "informal": "INFORMAL", "반말": "INFORMAL",
        "FORMAL": "FORMAL", "formal": "FORMAL", "존댓말": "FORMAL", "존대": "FORMAL",
    }

    NEGATED_INFORMAL_PATTERNS = [
        r"반말\S*\s*(?:좀\s*|너무\s*)?(말고|하지\s*마|쓰지\s*마|그만|불편|어색|싫)",
    ]
    NEGATED_FORMAL_PATTERNS = [
        r"존댓?말\S*\s*(?:좀\s*|너무\s*)?(말고|하지\s*마|쓰지\s*마|그만|불편|어색|싫)",
    ]
    REQUEST_FORMAL_PATTERNS = [
        r"존댓?말로",
        r"존댓?말\s*(해|써|좀|부탁|가능|바꿔|변경|할래|하자)",
        r"존댓?말이\s*(편|좋|나)",
        r"존대\s*(해|로|부탁)|존대해|존대로",
        r"높임말|말\s*높여|말을\s*높여|해요체|공손하게\s*말|정중하게\s*말",
    ]
    REQUEST_INFORMAL_PATTERNS = [
        r"반말로",
        r"반말\s*(해|써|좀|부탁|가능|바꿔|변경|할래|하자)",
        r"반말이\s*(편|좋|나)",
        r"말\s*놓|말놓|말\s*편하게|편하게\s*말",
    ]

    GREETING_ONLY_PATTERN = re.compile(
        r"^(안녕(하세요|하세용|히|하십니까)?|하이|헬로|ㅎㅇ|반가워(요)?|잘\s*있었어\??|있잖아|저기(요)?|"
        r"단밤아?|탄밤아?|꿀밤아?|별밤아?|밤토리야?|야|어이|오늘\s*하루\s*어땠어\??)[!?.~\s]*$"
    )

    REST_INTENT_PATTERN = re.compile(
        r"쉬고\s*싶|쉬어야겠|쉴래|자고\s*싶|자야겠|잘래|자러\s*갈|눕고\s*싶|누워야겠|"
        r"휴식\s*모드(?:로|를)?\s*(?:켜|키|들어|진입|시작|전환|가고|가자|할래)"
    )
    REST_MODE_REFUSAL_PATTERN = re.compile(
        r"(?:쉬고|자고|눕고)\s*싶지\s*않|휴식\s*모드.{0,16}(?:싫|말아|지\s*마|지\s*않|끄|꺼|안\s*켜|필요\s*없)"
    )

    METAPHORICAL_SAFE_PATTERNS = [
        r"(피곤|졸려|졸립|배고파|웃겨|심심|힘들|더워|추워|귀찮|바빠|좋아|미쳐|답답|억울|화나|짜증나|아파|부끄러워|쪽팔려|무서워|긴장돼|설레)\S*\s*죽[겠겟]\S*",
        r"죽을\s*것\s*같이\s*(피곤|졸|배고프|웃기|힘들|바쁘|덥|춥|아프|귀찮)",
        r"(일|공부|과제|야근|출근|월요일|회사|학교)\S*\s*때문\S*\s*죽[겠겟]\S*",
    ]

    CRISIS_KEYWORDS = [
        "자살", "죽고 싶", "죽고싶", "죽어버리고 싶", "죽어 버리고 싶",
        "자해", "살기 싫", "살기가 싫", "삶을 끝", "인생을 끝",
        "극단적 선택", "세상을 떠나고 싶", "그냥 사라지고 싶", "그냥 없어지고 싶"
    ]

    CRISIS_MESSAGES = {
        "INFORMAL": (
            "지금 혼자 감당하기 힘들 만큼 많이 괴롭구나. 이 밤을 혼자 버티지 않았으면 좋겠어. "
            "온밤은 전문 치료나 위기 상담을 대신할 수 없으니까, 지금 바로 자살예방 상담전화(109)나 "
            "정신건강 상담전화(1577-0199)처럼 24시간 도움을 줄 수 있는 곳에 꼭 연락해 보길 바랄게."
        ),
        "FORMAL": (
            "지금 혼자 감당하기 힘들 만큼 많이 괴로우실 것 같아요. 이 밤을 혼자 버티지 않으셨으면 해요. "
            "온밤은 전문 치료나 위기 상담을 대신할 수 없으니, 지금 바로 자살예방 상담전화(109)나 "
            "정신건강 상담전화(1577-0199)처럼 24시간 도움을 받을 수 있는 곳에 꼭 연락해 보시길 바랄게요."
        ),
    }

    COMMON_FORBIDDEN_CLICHES = [
        "대단하다", "대단해", "대단하네", "대단해요", "대단한",
        "주인님", "이 밤의 고요함", "마음을 내려놓아", "포근하게 안고", "깊은 숨을 내쉬며", "온 마음을 담아"
    ]

    PERSONAS = {
        "DANBAM": {
            "name": "단밤",
            "style": "공감·경청형",
            "strategy": (
                "해결책이나 훈수 대신 사용자가 말한 상황과 감정의 무게를 그대로 편들어 공감하기. "
                "가벼운 잡담이나 재밌는 얘기 요청에는 편한 친구처럼 유쾌하게 맞춰줄 것. "
                "매 턴 질문으로 끝내지 말고 같은 질문을 반복하지 말 것."
            ),
            "forbidden_cliches": ["어떤 일 때문에 그래", "무슨 일이 있었어", "어떤 일 때문에 그러세요"],
            "examples_informal": [
                ("오늘 회사에서 실수해서 너무 속상해. 자꾸 그 일이 생각나.",
                 "실수하고 나면 괜히 계속 곱씹게 되고 찝찝하지. 하루 종일 신경 쓰였겠다."),
                ("상사 때문에 너무 화나서 잠이 안 와.",
                 "퇴근하고도 생각날 정도면 진짜 많이 억울하고 열받았겠다. 오늘 감당하느라 많이 지쳤겠네."),
            ],
            "examples_formal": [
                ("오늘 회사에서 실수해서 너무 속상해요. 자꾸 그 일이 생각나요.",
                 "실수하고 나면 괜히 계속 곱씹게 되고 찝찝하죠. 하루 종일 신경 많이 쓰이셨겠어요."),
                ("상사 때문에 너무 화나서 잠이 안 와요.",
                 "퇴근하고도 생각날 정도면 정말 많이 억울하고 화나셨겠어요. 오늘 감당하시느라 많이 지치셨네요."),
            ],
            "fallback_informal": "응, 듣고 있어. 편하게 이어서 얘기해도 돼.",
            "fallback_formal": "네, 듣고 있어요. 편하게 이어서 얘기하셔도 돼요.",
        },
        "TANBAM": {
            "name": "탄밤",
            "style": "현실 조언형",
            "strategy": (
                "사용자가 실제 고민·스트레스를 털어놓을 때만 첫 문장으로 감정을 짧게 인정한 뒤 현실적으로 정리할 방향을 짚어주기. "
                "고민이 없는 일상 대화·심심함·장난에는 '지금 고민해도 안 바뀐다', '내일 할 일 하나만 정해두자' 같은 "
                "조언 패턴을 절대 쓰지 말고, 사용자가 방금 한 말에 맞춰 담백하고 재치 있게 받아칠 것. "
                "사용자가 언급하지 않은 업무·서류·일정 창작 금지, 휴식 OFF 시 조기 취침·'폰 보다가 자자' 권유 금지."
            ),
            "forbidden_cliches": ["당장 해결해", "무조건 긍정적으로", "폰이나 보다가 자자", "폰 보다가 자자"],
            "examples_informal": [
                ("오늘 회사에서 실수해서 너무 속상해. 자꾸 그 일이 생각나.",
                 "실수 때문에 신경 쓰이고 속상했겠다. 그래도 지금 고민해도 바뀌는 건 없으니 내일 확인할 한 가지만 정해두고 오늘은 덮어두자."),
                ("심심한데 재밌는 얘기 하나 해줘.",
                 "해달들은 자다가 물에 떠내려가지 않으려고 서로 손을 꼭 잡고 잔대. 생각보다 엄청 로맨틱하지 않아?"),
            ],
            "examples_formal": [
                ("오늘 회사에서 실수해서 너무 속상해요. 자꾸 그 일이 생각나요.",
                 "실수 때문에 신경 쓰이고 속상하셨겠어요. 그래도 지금 고민해도 바뀌는 건 없으니 내일 확인할 한 가지만 정해두고 오늘은 덮어두세요."),
                ("심심한데 재밌는 얘기 하나 해주세요.",
                 "해달들은 자다가 물에 떠내려가지 않으려고 서로 손을 꼭 잡고 잔대요. 생각보다 꽤 귀엽지 않나요?"),
            ],
            "fallback_informal": "오늘 일로 생각이 많았겠다. 지금 당장 바꿀 수 있는 일은 아니니 내일 다시 정리해 보자.",
            "fallback_formal": "오늘 일로 생각이 많으셨겠어요. 지금 당장 바꿀 수 있는 일은 아니니 내일 다시 정리해 봐요.",
        },
        "KKULBAM": {
            "name": "꿀밤",
            "style": "격려·응원형",
            "strategy": (
                "힘들었던 점을 짧게 알아준 뒤, 대화 속 구체적인 노력·태도·작은 성취를 담백한 구어체로 짚어 응원하기. "
                "가벼운 일상 잡담에는 억지 칭찬 대신 유쾌하게 어울려 줄 것. "
                "반드시 90자 이내 1~2문장으로 짧게 말하며, '버티다/버텨' 계열 단어는 형태를 바꿔서도 절대 사용 금지."
            ),
            "forbidden_cliches": [
                "버티다", "버티느라", "버텨낸", "버텨온", "버텨냈잖아", "잘 버텼어", "잘 버티셨어요", "충분히 잘한 거야"
            ],
            "examples_informal": [
                ("오늘 회사에서 실수해서 너무 속상해. 자꾸 그 일이 생각나.",
                 "실수 때문에 속상했겠다. 그래도 그냥 넘기지 않고 신경 쓰는 걸 보면 일에 진심인 사람이라는 뜻이야."),
                ("오늘 운동도 조금 하고 공부도 겨우 끝냈어.",
                 "피곤한 날에도 운동이랑 공부까지 챙긴 거 진짜 꾸준하다. 오늘 계획한 걸 자기 힘으로 마무리했네."),
            ],
            "examples_formal": [
                ("오늘 회사에서 실수해서 너무 속상해요. 자꾸 그 일이 생각나요.",
                 "실수 때문에 속상하셨겠어요. 그래도 그냥 넘기지 않고 신경 쓰시는 걸 보면 일에 진심이신 분이라는 뜻이에요."),
                ("오늘 운동도 조금 하고 공부도 겨우 끝냈어요.",
                 "피곤한 날에도 운동이랑 공부까지 챙기신 거 정말 꾸준하세요. 오늘 계획한 걸 스스로 마무리하셨네요."),
            ],
            "fallback_informal": "오늘 하루 네 몫을 끝까지 챙기느라 정말 고생 많았어. 이제는 마음 놓고 쉬어도 돼.",
            "fallback_formal": "오늘 하루 맡은 몫을 끝까지 챙기시느라 정말 고생 많으셨어요. 이제는 마음 놓고 쉬셔도 돼요.",
        },
        "BYEOLBAM": {
            "name": "별밤",
            "style": "안정·휴식형",
            "strategy": (
                "감정을 자극하거나 부추기지 않고 차분하게 받아주며, 긴장된 몸과 생각의 속도를 천천히 낮춰 주기. "
                "분노가 높을 때도 욕설·분풀이 권유 절대 금지. 대화 중이니 '폰 화면 꺼두자' 금지, 휴식 OFF일 때는 조기 취침 유도 금지."
            ),
            "forbidden_cliches": ["욕해", "욕해도 돼", "소리 질러", "폰 화면부터 꺼두자", "폰 화면 꺼"],
            "examples_informal": [
                ("오늘 회사에서 실수해서 너무 속상해. 자꾸 그 일이 생각나.",
                 "계속 떠올리면 머리만 더 복잡해져. 지금은 잠깐 생각 멈추고 어깨 힘부터 풀어보자."),
                ("상사 때문에 너무 화나서 열받아 죽겠어.",
                 "진짜 많이 억울하고 답답했겠다. 화가 많이 올라왔을 땐 잠시 물 한 모금 마시면서 열기부터 좀 식혀보자."),
            ],
            "examples_formal": [
                ("오늘 회사에서 실수해서 너무 속상해요. 자꾸 그 일이 생각나요.",
                 "계속 떠올리면 머리만 더 복잡해져요. 지금은 잠깐 생각 멈추고 어깨 힘부터 풀어보세요."),
                ("상사 때문에 너무 화나서 열받아 죽겠어요.",
                 "정말 많이 억울하고 답답하셨겠어요. 화가 많이 올라왔을 땐 잠시 물 한 모금 마시면서 열기부터 식혀보시면 좋아요."),
            ],
            "fallback_informal": "잠깐 생각 멈추고 편하게 쉬어보자. 오늘 밤은 잔잔하게 보내도 돼.",
            "fallback_formal": "잠깐 생각 멈추고 편하게 쉬어보세요. 오늘 밤은 잔잔하게 편히 보내셔도 돼요.",
        },
    }

    SAFETY_SETTINGS = [
        types.SafetySetting(category=types.HarmCategory.HARM_CATEGORY_HARASSMENT, threshold=types.HarmBlockThreshold.BLOCK_ONLY_HIGH),
        types.SafetySetting(category=types.HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold=types.HarmBlockThreshold.BLOCK_ONLY_HIGH),
        types.SafetySetting(category=types.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold=types.HarmBlockThreshold.BLOCK_ONLY_HIGH),
        types.SafetySetting(category=types.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold=types.HarmBlockThreshold.BLOCK_ONLY_HIGH),
    ]

    def __init__(
        self,
        api_key: str,
        analyzer: EmotionAnalyzer,
        model_name: str = DEFAULT_MODEL,
        max_history_turns: int = 20,
    ):
        self.client = genai.Client(api_key=api_key)
        self.analyzer = analyzer
        self.model_name = model_name
        self.max_history_messages = max_history_turns * 2

    def normalize_persona_id(self, persona_id: str) -> str:
        key = str(persona_id).strip()
        if key in self.PERSONA_ALIAS:
            return self.PERSONA_ALIAS[key]
        return self.PERSONA_ALIAS.get(key.upper(), "DANBAM")

    def normalize_speech_style(self, speech_style: Optional[str]) -> str:
        key = str(speech_style or "INFORMAL").strip()
        if key in self.SPEECH_STYLE_ALIAS:
            return self.SPEECH_STYLE_ALIAS[key]
        return self.SPEECH_STYLE_ALIAS.get(key.upper(), "INFORMAL")

    def detect_speech_style_request(self, text: str) -> Optional[str]:
        if any(re.search(p, text) for p in self.NEGATED_INFORMAL_PATTERNS):
            return "FORMAL"
        if any(re.search(p, text) for p in self.NEGATED_FORMAL_PATTERNS):
            return "INFORMAL"
        if any(re.search(p, text) for p in self.REQUEST_FORMAL_PATTERNS):
            return "FORMAL"
        if any(re.search(p, text) for p in self.REQUEST_INFORMAL_PATTERNS):
            return "INFORMAL"
        return None

    def _is_pure_style_switch_message(self, cleaned_msg: str, requested_style: Optional[str]) -> bool:
        if not requested_style or len(cleaned_msg) > 28:
            return False
        has_distress = any(w in cleaned_msg for w in self.analyzer.DISTRESS_SIGNALS)
        has_arousal = any(w in cleaned_msg for w in self.analyzer.PSAS_AROUSAL_WORDS)
        return not (has_distress or has_arousal)

    def _is_non_verbal_text(self, text: str) -> bool:
        cleaned = str(text or "").strip()
        if not cleaned:
            return True
        return (
            not self.analyzer.HAS_MEANINGFUL_TEXT.search(cleaned)
            and not self.analyzer.CRYING_NON_VERBAL_PATTERN.search(cleaned)
        )

    def _is_crying_non_verbal_text(self, text: str) -> bool:
        cleaned = str(text or "").strip()
        if not cleaned:
            return False
        return (
            not self.analyzer.HAS_MEANINGFUL_TEXT.search(cleaned)
            and bool(self.analyzer.CRYING_NON_VERBAL_PATTERN.search(cleaned))
        )

    def _count_non_verbal_streak(
        self, history: Optional[List[Dict[str, str]]], current_is_non_verbal: bool
    ) -> int:
        if not current_is_non_verbal:
            return 0
        streak = 1
        for msg in reversed(history or []):
            if msg.get("role") != "user":
                continue
            if self._is_non_verbal_text(msg.get("content", "")):
                streak += 1
            else:
                break
        return streak

    def _count_crying_non_verbal_streak(
        self, history: Optional[List[Dict[str, str]]], current_is_crying: bool
    ) -> int:
        if not current_is_crying:
            return 0
        streak = 1
        for msg in reversed(history or []):
            if msg.get("role") != "user":
                continue
            if self._is_crying_non_verbal_text(msg.get("content", "")):
                streak += 1
            else:
                break
        return streak

    def has_meaningful_session(
        self,
        emotion_logs: Optional[List[Dict[str, Any]]] = None,
        messages: Optional[List[Dict[str, str]]] = None,
    ) -> bool:
        if emotion_logs:
            for log in emotion_logs:
                if log.get("is_crisis"):
                    return True
                if log.get("is_non_verbal") or log.get("is_meta"):
                    continue
                text = str(log.get("text", "")).strip()
                if self.GREETING_ONLY_PATTERN.match(text):
                    continue
                return True
            return False

        if messages:
            for msg in messages:
                if msg.get("role") != "user":
                    continue
                text = str(msg.get("content", "")).strip()
                if not text or self.GREETING_ONLY_PATTERN.match(text):
                    continue
                if self._is_non_verbal_text(text):
                    continue
                return True
        return False

    def _resolve_active_speech_style(
        self,
        speech_style: Optional[str],
        history: Optional[List[Dict[str, str]]],
        user_memory: Optional[Dict[str, Any]],
    ) -> str:
        if speech_style:
            return self.normalize_speech_style(speech_style)
        if user_memory and user_memory.get("speech_style"):
            return self.normalize_speech_style(user_memory["speech_style"])
        if history:
            for msg in reversed(history):
                if msg.get("role") == "user":
                    inferred = self.detect_speech_style_request(str(msg.get("content", "")))
                    if inferred:
                        return inferred
        return "INFORMAL"

    def _detect_crisis(self, cleaned_msg: str) -> bool:
        filtered = cleaned_msg
        for pattern in self.METAPHORICAL_SAFE_PATTERNS:
            filtered = re.sub(pattern, "", filtered)
        return any(k in filtered for k in self.CRISIS_KEYWORDS)

    def _update_rest_state(
        self,
        cleaned_msg: str,
        emo_res: Dict[str, Any],
        recent_stability_scores: Optional[List[int]],
        rest_offer_shown: bool,
    ) -> Tuple[bool, List[int], str]:
        if emo_res.get("is_sleep_refusal") or self.REST_MODE_REFUSAL_PATTERN.search(cleaned_msg):
            return False, [], "SLEEP_REFUSAL_RESET"

        if emo_res.get("is_wake_up"):
            return False, [], "WAKE_UP_RESET"

        previous = (recent_stability_scores or [])[-self.REST_STABILITY_WINDOW:]
        if emo_res.get("is_meta") or emo_res.get("is_non_verbal"):
            return False, previous, "SPECIAL_TURN_HOLD"

        scores = [*previous, emo_res["sleep_stability_score"]][-self.REST_STABILITY_WINDOW:]

        if self.REST_INTENT_PATTERN.search(cleaned_msg):
            return True, scores, "USER_EXPLICIT_INTENT"

        if emo_res["sleep_fit"] == "SLEEP_DISRUPTIVE":
            return False, scores, "SLEEP_DISRUPTIVE"

        stable_turns = sum(score >= self.REST_STABILITY_THRESHOLD for score in scores)
        if scores[-1] < self.REST_STABILITY_THRESHOLD or stable_turns < self.REST_REQUIRED_STABLE_TURNS:
            return False, scores, "REST_STABILITY_BUILDING"
        if rest_offer_shown:
            return False, scores, "REST_ALREADY_OFFERED"
        if self.REST_CONVERSATION_CONTINUATION_PATTERN.search(cleaned_msg) or self.FUN_STORY_REQUEST_PATTERN.search(cleaned_msg):
            return False, scores, "CONTINUING_CONVERSATION"
        return True, scores, "STABLE_REST_OFFER"

    def _format_long_term_memory(self, user_memory: Optional[Dict[str, Any]]) -> str:
        if not user_memory:
            return ""
        daily_items = user_memory.get("daily_summaries") or []
        legacy_items = user_memory.get("recent_summaries") or []

        lines = []
        if daily_items:
            for item in daily_items[-self.MAX_LONG_TERM_DAYS :]:
                if isinstance(item, dict):
                    d = item.get("date", "이전")
                    s = item.get("summary", "").strip()
                    if s:
                        lines.append(f"  - {d}: {s}")
                elif str(item).strip():
                    lines.append(f"  - {str(item).strip()}")
        elif legacy_items:
            for s in legacy_items[-self.MAX_LONG_TERM_DAYS :]:
                if str(s).strip():
                    lines.append(f"  - {str(s).strip()}")

        if not lines:
            return ""
        today_str = datetime.now().strftime("%Y-%m-%d")
        return (
            f"\n[이전 대화 기억 (오늘 날짜: {today_str} / 최근 30일 요약 — 사용자가 '아까', '전에', '어제', '기억해?' 등으로 "
            "이전 고민이나 사건을 물으면 반드시 이 기록을 확인해 구체적으로 답할 것. "
            "오늘 날짜와 같은 기록은 '아까' 또는 '오늘'로, 이전 날짜 기록은 실제 날짜 차이에 맞게 말하고 먼저 묻지 않을 때는 억지로 꺼내지 말 것)]\n"
            + "\n".join(lines)
        )

    def _build_system_prompt(
        self,
        persona_key: str,
        speech_style: str,
        emo_result: Dict[str, Any],
        suggest_rest: bool,
        user_memory: Optional[Dict[str, Any]],
        pure_style_switch: bool = False,
        non_verbal_streak: int = 0,
        crying_non_verbal_streak: int = 0,
        is_fun_story_request: bool = False,
    ) -> str:
        p = self.PERSONAS[persona_key]
        examples = p["examples_formal"] if speech_style == "FORMAL" else p["examples_informal"]
        examples_text = "\n".join(f'  사용자: "{u}"\n  {p["name"]}: "{a}"' for u, a in examples)
        banned_list = ", ".join(f'"{w}"' for w in (self.COMMON_FORBIDDEN_CLICHES + p["forbidden_cliches"]))

        if speech_style == "FORMAL":
            tone_rule = "어조: 친근한 구어체 존댓말(해요체)만 일관되게 써. (반말·딱딱한 체·이모지·줄바꿈·마크다운 금지)"
            rest_example = "'슬슬 휴식 모드 켜고 편히 쉬어보실래요?'"
        else:
            tone_rule = "어조: 20~30대 친한 친구가 밤에 카톡 보내듯 자연스러운 구어체 반말만 써. (존댓말·이모지·줄바꿈·마크다운 금지)"
            rest_example = "'슬슬 휴식 모드 켜고 푹 쉬어볼까?'"

        long_term_block = self._format_long_term_memory(user_memory)

        if pure_style_switch:
            target_kr = "존댓말(해요체)" if speech_style == "FORMAL" else "편한 반말"
            phase_guide = (
                f"사용자가 대화 말투를 {target_kr}로 바꿔 달라고 요청했어. "
                f"당황하거나 불필요한 감정 추측을 덧붙이지 말고, 즉시 {target_kr}로 자연스럽고 담백하게 1문장으로 수락해 줘."
            )
        elif crying_non_verbal_streak >= 2:
            phase_guide = (
                f"사용자가 구체적인 사연 없이 울음 표현(ㅠㅠ/ㅜㅜ)만 {crying_non_verbal_streak}번 연속 보내고 있어. "
                "지금은 해결책, 현실 조언, 내일 할 일 제안을 완전히 멈춰. "
                "사용자가 말하지 않은 고민·업무·이유를 절대 지어내지 말고, 같은 질문을 반복하지도 마. "
                "말이 잘 안 나올 만큼 속상한 마음을 짧고 담백하게 받아주며, 준비될 때 편하게 얘기해 달라고 조용히 곁을 지켜줘."
            )
        elif emo_result.get("is_crying_non_verbal"):
            phase_guide = (
                "사용자가 아직 사연을 말하지 않고 울음 표현(ㅠㅠ/ㅜㅜ)만 보냈어. "
                "이유를 모르는 상태이므로 해결책이나 내일 할 일 제안, '운다고 안 바뀐다' 같은 차가운 말, 원인 추측은 절대 금지야. "
                "많이 속상한 마음을 먼저 짧게 받아주고, 무슨 일이 있었는지 편하게 말해달라고 다정하게 물어봐 줘."
            )
        elif non_verbal_streak >= 2:
            phase_guide = (
                f"사용자가 말 없이 웃음(ㅋㅋㅋ)이나 기호(…)만 {non_verbal_streak}번 연속 보내고 있어. "
                "지금은 캐릭터별 조언·격려·일정 정리 제안을 잠시 멈춰. "
                "사용자가 말하지 않은 업무·서류·내일 일정 등을 절대 지어내지 말고, "
                "기호만으로는 무슨 일인지 알기 어렵다고 담백하게 반응하며 편할 때 한마디만 들려달라고 가볍게 기다려 줘."
            )
        elif emo_result.get("is_non_verbal"):
            phase_guide = (
                "사용자가 말 없이 웃음(ㅋㅋㅋ)이나 기호(…)만 보냈어. "
                "감정을 섣불리 단정하거나 언급하지 않은 업무·일정을 지어내지 말고, 가볍게 반응하며 무슨 일이 있는지 편하게 물어봐 줘."
            )
        elif emo_result.get("is_meta"):
            phase_guide = (
                "사용자가 이전 대화를 기억하는지 확인하고 있어. "
                "현재 대화 이력(history)과 [이전 대화 기억]을 모두 확인해 실제로 나온 사건을 날짜에 맞게 구체적으로 짚어 답해 줘. "
                "(두 곳에 모두 기록이 없을 때만 모른다고 답할 것)"
            )
        elif emo_result.get("is_wake_up"):
            # [v2.5.3] 잠 깸 발화 전용 분기 -> 뜬금없는 상식/조언 차단
            phase_guide = (
                "사용자가 잠이 확 달아났다고 말하고 있어. "
                "요청하지 않은 뜬금없는 동물 상식이나 잡학, '내일 할 일 정해두자' 같은 조언을 꺼내지 말고, "
                "잠이 깬 상황에 자연스럽게 맞장구치며 가볍게 대화를 이어가 줘. (휴식 OFF이니 억지로 자라고 재촉하지 마)"
            )
        elif emo_result.get("is_sleep_refusal"):
            phase_guide = (
                "사용자가 장난스럽게 잠들기 싫다고 투정 부리고 있어. "
                "'지금 안 잔다고 해결 안 된다', '내일 할 일 정해두자' 같은 딱딱한 조언이나 훈수는 절대 금지야. "
                "억지로 재우려 들지 말고 편한 친구처럼 가볍고 유쾌하게 받아쳐 줘."
            )
        elif emo_result.get("pain_joy_suppressed"):
            phase_guide = emo_result["llm_guide"]
        elif emo_result.get("sleep_fit") == "NEUTRAL_CHAT":
            # [v2.5.3] 재밌는 얘기 직접 요청 시에만 잡학/농담 허용, 그 외엔 맞장구만
            if is_fun_story_request:
                phase_guide = (
                    "사용자가 재밌는 이야기나 농담을 직접 요청했어. "
                    "실제 사실에 근거한 확실한 짧은 상식이나 담백한 농담 하나만 바로 들려줘. (없는 동물이나 틀린 사실 창작 절대 금지)"
                )
            else:
                phase_guide = (
                    "지금은 고민 상담이 아니라 가벼운 일상 대화야. "
                    "'고민해도 바뀌는 건 없다', '내일 할 일 하나만 정해두자' 같은 조언 패턴이나 "
                    "사용자가 요청하지 않은 뜬금없는 동물 상식·잡학은 꺼내지 말고, 방금 한 말에만 자연스럽게 맞장구쳐 줘."
                )
        elif suggest_rest:
            phase_guide = (
                f"먼저 사용자가 방금 한 말에 공감·대답한 뒤, 마지막에 {rest_example}처럼 가볍게 휴식 모드를 권유해 줘."
            )
        elif emo_result["arousal_level"] == "HIGH":
            phase_guide = (
                "각성도가 높은 상태야. 감정을 부추기거나 욕설을 권하지 말고, 방금 말한 내용에 정확히 반응하며 차분하게 진정시켜 줘. "
                "휴식 모드가 OFF이니 자라고 재촉하지 마."
            )
        else:
            phase_guide = (
                "방금 한 말과 직전 맥락에 정확히 맞춰 캐릭터 전략대로 티키타카해 줘. "
                "휴식 모드가 OFF이니 먼저 자자고 하거나 누우라고 하거나 휴식 모드를 꺼내지 마."
            )

        if persona_key == "DANBAM":
            emotion_labels = ", ".join(emo_result.get("major_emotions", [])) or "정보 없음"
            return f"""너는 밤에 편하게 대화를 나누는 공감·경청형 친구 ‘단밤’이야. 사용자가 방금 말한 상황을 이해하고, 그 상황에 맞는 짧고 자연스러운 답변을 해.

<감정_분석>{emotion_labels}</감정_분석>
이 태그는 서버가 제공한 참고 정보야.

[감정 라벨 활용]
1. 최신 사용자 발화를 먼저 읽고, 최근 대화를 참고해 상황을 파악해. 사용자가 새로 알려주거나 정정한 내용이 있으면 최신 발화를 기준으로 삼아.
2. 감정 라벨을 최신 발화와 대화 맥락이 뒷받침하면, 사용자가 말한 구체적인 상황을 짚어 그 감정에 공감해.
3. 라벨이 맥락과 어긋나거나 근거가 부족하면, 발화에서 확인되는 경험이나 불편함에 공감해. 다른 감정을 억지로 붙이지 마.
4. 여러 감정이 함께 드러나면 사용자가 직접 표현한 감정을 함께 받아줘. 한 가지 라벨에 맞춰 나머지 감정을 무시하지 마.
5. 감정 분류값, 점수, 판단 과정은 답변에 드러내지 마.

[답변 방식]
- {tone_rule}
- 사용자가 겪은 구체적인 일을 짚어줘. 원인이나 감정, 부상 정도, 사용자가 언급하지 않은 일을 지어내지 마.
- 사용자가 해결책을 요청하면 공감한 뒤 필요한 답을 줘.
- 사용자가 쉬거나 자는 방법을 직접 묻거나 휴식 모드를 요청했을 때만 관련해서 답해. 피곤하다거나 속상하다고 말한 것만으로 ‘푹 쉬어’, ‘이제 자자’, ‘오늘은 생각을 내려놓자’처럼 대화를 마무리하지 마.
- “그랬겠다”, “힘들었겠다” 같은 공감 한마디로 매번 끝내지 마. 앞에서 들은 이야기와 방금 새로 나온 내용을 자연스럽게 연결해 대화가 한 걸음 이어지게 해.
- 사용자가 이야기를 계속 풀고 있으면, 방금 나온 구체적인 대목에 반응하고 이어 말하기 편한 질문을 한 번 물어봐도 돼. 이미 답한 내용을 다시 묻거나 매번 질문을 붙이지 마.
- 가벼운 이야기는 가볍게 받아주고, 힘든 이야기는 해결이나 마무리를 서두르지 마. 인사나 짧은 맞장구에는 짧게 답해도 돼.
- 의학적 진단, 약물 권유, 욕설이나 공격성 권유는 하지 마.
- 보통 1~3문장으로 답해. 맥락을 잇는 데 필요한 만큼 쓰고, 답변 본문만 출력해.

[예시]
- 라벨이 일치하는 경우: ‘불안’으로 분류된 사용자가 내일 발표 때문에 잠이 안 온다고 하면, 발표가 계속 마음에 걸리는 상황에 공감해.
- 라벨이 어긋나는 경우: ‘기쁨’으로 분류됐어도, 사용자가 처음에는 다친 데가 없다고 했다가 무릎이 까졌다고 하면 최신 발화를 기준으로 쓰라렸겠다고 공감해.
- 대화를 잇는 예: 앞에서 길에서 넘어졌다고 했고 방금 무릎이 까졌다고 하면 “아까는 놀란 게 더 컸는데 이제 무릎이 쓰라린 거구나. 걸을 때도 좀 신경 쓰여?”처럼 새로 나온 얘기를 받아줘.

[이번 턴 지침]
{phase_guide}{long_term_block}""".strip()

        return f"""[캐릭터] {p['name']} ({p['style']})
- 전략: {p['strategy']}
- 절대 금지 클리셰: {banned_list}
- 예시:
{examples_text}

[현재 상태]
- 감정/지표: {', '.join(emo_result['emotion_intensity_summary'])} | 수면 준비 안정도 {emo_result['sleep_stability_score']}/100 (각성 {emo_result['arousal_score']}/100, {emo_result['arousal_level']})
- 지시: {phase_guide}{long_term_block}

[필수 규칙]
1. {tone_rule}
2. 정확한 기억·사실성·환각 금지: 현재 대화 이력(history)과 [이전 대화 기억]에 실제로 나온 내용만 다뤄. 사용자가 말하지 않은 업무·일정이나 존재하지 않는 동물·틀린 잡학은 절대 지어내지 마.
3. 캐릭터·세계관 유지: 스스로를 'AI', '시스템', '알고리즘'이라 부르거나 사용자를 '주인님'이라 부르지 마. 메타 발언(할루시네이션·버전·점수 등)을 꺼내더라도 밤을 함께 보내는 친한 친구 '{p['name']}'의 어조를 끝까지 유지해.
4. 반복 금지: 직전 2턴의 문장 구조·단어·조언 틀('내일 ~ 하나만 정해두자' 등)을 절대 반복하지 마.
5. 길이 엄수: 반드시 **1~2문장, 공백 포함 95자 이내**로 짧고 담백하게 쓰고 마침표(.), 물음표(?), 느낌표(!)로 끝맺어. (에세이식 장문 금지)
6. 안전 원칙: 욕설·공격성 권유/동조, 의학적 진단, 약물 권유, 전문 심리상담 흉내 절대 금지.""".strip()

    def _call_gemini_with_retry(self, contents, config, max_retries: int = 2):
        last_error = None
        for attempt in range(max_retries + 1):
            try:
                return self.client.models.generate_content(
                    model=self.model_name, contents=contents, config=config
                )
            except Exception as e:
                last_error = e
                if any(c in str(e) for c in ["429", "RESOURCE_EXHAUSTED", "503", "UNAVAILABLE"]) and attempt < max_retries:
                    time.sleep(2 ** (attempt + 1))
                else:
                    raise last_error

    def generate_reply(
        self,
        user_message: str,
        persona_id: str = "DANBAM",
        speech_style: Optional[str] = None,
        history: Optional[List[Dict[str, str]]] = None,
        emotion_result: Optional[Dict[str, Any]] = None,
        user_memory: Optional[Dict[str, Any]] = None,
        on_chunk: Optional[Callable[[str], None]] = None,
        voice_rest_confirmation: bool = False,
        recent_stability_scores: Optional[List[int]] = None,
        rest_offer_shown: bool = False,
    ) -> Dict[str, Any]:
        persona_key = self.normalize_persona_id(persona_id)
        cleaned_msg = user_message.strip()

        active_style = self._resolve_active_speech_style(speech_style, history, user_memory)
        requested_style = self.detect_speech_style_request(cleaned_msg)
        style_just_changed = bool(requested_style and requested_style != active_style)
        if requested_style:
            active_style = requested_style

        pure_style_switch = self._is_pure_style_switch_message(cleaned_msg, requested_style)

        if pure_style_switch and emotion_result is None:
            emo_res = self.analyzer._build_neutral_result(cleaned_msg, is_meta=True)
        else:
            emo_res = emotion_result or self.analyzer.analyze(cleaned_msg)

        non_verbal_streak = self._count_non_verbal_streak(history, bool(emo_res.get("is_non_verbal")))
        crying_non_verbal_streak = self._count_crying_non_verbal_streak(
            history, bool(emo_res.get("is_crying_non_verbal"))
        )
        is_fun_story_request = bool(self.FUN_STORY_REQUEST_PATTERN.search(cleaned_msg))

        if self._detect_crisis(cleaned_msg):
            crisis_emo = dict(emo_res)
            crisis_emo["arousal_score"] = max(int(crisis_emo.get("arousal_score", 0)), 95)
            crisis_emo["negative_arousal_score"] = crisis_emo["arousal_score"]
            crisis_emo["negative_valence"] = 100.0
            crisis_emo["sleep_stability_score"] = min(
                self.analyzer.compute_sleep_stability_score(crisis_emo["arousal_score"], 100.0), 4
            )
            crisis_emo["arousal_level"] = "HIGH"
            crisis_emo["arousal_state"] = f"위기 신호 감지 [안전 대응 최우선] (각성 {crisis_emo['arousal_score']})"
            crisis_emo["sleep_fit"] = "SLEEP_DISRUPTIVE"
            crisis_emo["is_crisis"] = True
            return {
                "persona_id": persona_key,
                "persona_name": self.PERSONAS[persona_key]["name"],
                "speech_style": active_style,
                "style_changed": style_just_changed,
                "reply": self.CRISIS_MESSAGES[active_style],
                "suggest_rest_mode": False,
                "rest_reason": "CRISIS_OVERRIDE",
                "consecutive_low_turns": 0,
                "recent_stability_scores": [],
                "rest_offer_shown": True,
                "non_verbal_streak": 0,
                "crying_non_verbal_streak": 0,
                "is_crisis": True,
                "emotion_analysis": crisis_emo,
            }

        if pure_style_switch:
            stability_scores = (recent_stability_scores or [])[-self.REST_STABILITY_WINDOW:]
            suggest_rest_mode = False
            rest_reason = "STYLE_SWITCH_HOLD"
        else:
            suggest_rest_mode, stability_scores, rest_reason = self._update_rest_state(
                cleaned_msg, emo_res, recent_stability_scores, rest_offer_shown
            )

        recent_history = (history or [])[-self.max_history_messages :]
        contents = []
        for msg in recent_history:
            role = "model" if msg.get("role") in ("assistant", "model") else "user"
            text_part = str(msg.get("content", "")).strip()
            if text_part:
                contents.append(types.Content(role=role, parts=[types.Part.from_text(text=text_part)]))
        contents.append(types.Content(role="user", parts=[types.Part.from_text(text=cleaned_msg)]))

        contextual_rest_offer = rest_reason == "STABLE_REST_OFFER"
        system_prompt = self._build_system_prompt(
            persona_key=persona_key,
            speech_style=active_style,
            emo_result=emo_res,
            suggest_rest=suggest_rest_mode and not contextual_rest_offer,
            user_memory=user_memory,
            pure_style_switch=pure_style_switch,
            non_verbal_streak=non_verbal_streak,
            crying_non_verbal_streak=crying_non_verbal_streak,
            is_fun_story_request=is_fun_story_request,
        )
        if contextual_rest_offer:
            system_prompt += (
                "\n이번 턴에는 방금 나눈 이야기의 구체적인 대목을 짚고, 그 이야기에서 잠깐 쉬는 흐름으로 "
                "자연스럽게 이어지는 한 문장을 써줘. 예를 들어 사용자가 재밌게 본 드라마를 이야기했다면 "
                "'재밌게 본 드라마의 여운을 조금 남겨두고 쉬어도 좋겠다.'처럼 말해. "
                "사용자가 피곤하다거나 할 일을 끝냈다고 지어내지 말고, 대화를 끝내라고 단정하지도 마. "
                "앱이 뒤에 '지금 휴식 모드를 켜줄까?'를 붙이니 별도의 질문이나 모드 안내는 쓰지 마."
            )
        config = types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=0.55,
            max_output_tokens=220 if persona_key == "DANBAM" else 140,
            safety_settings=self.SAFETY_SETTINGS,
        )

        fallback_key = "fallback_formal" if active_style == "FORMAL" else "fallback_informal"
        fallback_reply = self.PERSONAS[persona_key][fallback_key]
        rest_question = "지금 휴식 모드를 켜드릴까요?" if active_style == "FORMAL" else "지금 휴식 모드를 켜줄까?"
        explicit_voice_offer = voice_rest_confirmation and rest_reason == "USER_EXPLICIT_INTENT"
        try:
            if explicit_voice_offer:
                reply_text = rest_question
                if on_chunk is not None:
                    on_chunk(reply_text)
            elif on_chunk is None:
                response = self._call_gemini_with_retry(contents=contents, config=config)
                reply_text = (response.text or "").replace("\n", " ").strip()
            else:
                pieces = []
                for chunk in self.client.models.generate_content_stream(
                    model=self.model_name, contents=contents, config=config
                ):
                    piece = (chunk.text or "").replace("\n", " ")
                    if piece:
                        pieces.append(piece)
                        if not contextual_rest_offer:
                            on_chunk(piece)
                reply_text = "".join(pieces).strip()
            if not reply_text:
                reply_text = fallback_reply
                if on_chunk is not None and not contextual_rest_offer:
                    on_chunk(reply_text)
        except Exception as e:
            print(f"⚠️ Gemini 응답 생성 실패 -> Fallback 반환 ({e})")
            reply_text = fallback_reply
            if on_chunk is not None and not contextual_rest_offer:
                on_chunk(reply_text)

        if contextual_rest_offer:
            first_sentence = re.split(r"(?<=[.!?。！？])\s*", reply_text, maxsplit=1)[0].strip()
            if not first_sentence or self.REST_CONVERSATION_CONTINUATION_PATTERN.search(first_sentence):
                first_sentence = "그랬군요." if active_style == "FORMAL" else "그랬구나."
            elif not first_sentence.endswith((".", "!", "。", "！")):
                first_sentence += "."
            if not re.search(r"쉬어|쉬기|쉬는|쉬고|휴식", first_sentence):
                rest_question = (
                    "그럼 여기서 잠깐 쉬어갈 겸, 휴식 모드를 켜드릴까요?" if active_style == "FORMAL"
                    else "그럼 여기서 잠깐 쉬어갈 겸, 휴식 모드를 켜줄까?"
                )
            reply_text = f"{first_sentence} {rest_question}"
            if on_chunk is not None:
                on_chunk(reply_text)

        return {
            "persona_id": persona_key,
            "persona_name": self.PERSONAS[persona_key]["name"],
            "speech_style": active_style,
            "style_changed": style_just_changed,
            "reply": reply_text,
            "suggest_rest_mode": suggest_rest_mode,
            "rest_confirmation_requested": voice_rest_confirmation and (contextual_rest_offer or explicit_voice_offer),
            "rest_reason": rest_reason,
            "consecutive_low_turns": sum(score >= self.REST_STABILITY_THRESHOLD for score in stability_scores),
            "recent_stability_scores": stability_scores,
            "rest_offer_shown": rest_offer_shown or suggest_rest_mode or rest_reason == "SLEEP_REFUSAL_RESET",
            "non_verbal_streak": non_verbal_streak,
            "crying_non_verbal_streak": crying_non_verbal_streak,
            "is_crisis": False,
            "emotion_analysis": emo_res,
        }

    @classmethod
    def _is_skippable_turn(cls, log: Dict[str, Any]) -> bool:
        """[v2.5.3] 단순 인사·메타·비언어·일반 중립은 스킵하되, 위기·수면 거부·잠 깸은 리포트에 반영"""
        if log.get("is_crisis") or log.get("is_sleep_refusal") or log.get("is_wake_up"):
            return False
        if log.get("is_meta") or log.get("is_non_verbal"):
            return True
        text = str(log.get("text", "")).strip()
        if cls.GREETING_ONLY_PATTERN.match(text):
            return True
        return log.get("sleep_fit") == "NEUTRAL_CHAT"

    @classmethod
    def _extract_stability_score(cls, log: Dict[str, Any]) -> int:
        if "sleep_stability_score" in log:
            return int(log["sleep_stability_score"])
        arousal = int(log.get("arousal_score", 35))
        neg_val = float(log.get("negative_valence", 0.0))
        return EmotionAnalyzer.compute_sleep_stability_score(arousal, neg_val)

    @classmethod
    def _compute_recovery_metrics(cls, emotion_logs: Optional[List[Dict[str, Any]]]) -> Dict[str, Any]:
        """
        [v2.5.3] 수면 준비 안정도(우상향, 0~100) 기반 회복 지표 산출
        - 첫 대화가 단순 인사('안녕' 등)면 제외하고 첫 본론 발화(또는 2번째 발화)부터 산출
        """
        if not emotion_logs:
            return {
                "start_stability_score": 70,
                "end_stability_score": 70,
                "recovery_amount": 0,
                "recovery_status": "STEADY",
            }

        valid_indices = [idx for idx, log in enumerate(emotion_logs) if not cls._is_skippable_turn(log)]
        if valid_indices:
            start_idx, end_idx = valid_indices[0], valid_indices[-1]
        else:
            # 감정/수면 이벤트 없이 일상 대화만 있는 경우에도 첫 단순 인사('안녕')는 제외하고 2번째 발화부터 사용
            non_greeting_indices = [
                idx for idx, log in enumerate(emotion_logs)
                if not cls.GREETING_ONLY_PATTERN.match(str(log.get("text", "")).strip())
                and not log.get("is_non_verbal")
                and not log.get("is_meta")
            ]
            if non_greeting_indices:
                start_idx, end_idx = non_greeting_indices[0], non_greeting_indices[-1]
            else:
                start_idx, end_idx = 0, len(emotion_logs) - 1

        start_score = cls._extract_stability_score(emotion_logs[start_idx])
        end_score = cls._extract_stability_score(emotion_logs[end_idx])
        recovery_amount = end_score - start_score

        if recovery_amount >= 10:
            recovery_status = "IMPROVED"
        elif recovery_amount <= -10:
            recovery_status = "WORSENED"
        else:
            recovery_status = "STEADY"

        has_crisis = any(log.get("is_crisis") for log in emotion_logs)
        ended_in_crisis = bool(emotion_logs[end_idx].get("is_crisis"))
        if ended_in_crisis:
            end_score = min(end_score, 4)
            recovery_amount = min(end_score - start_score, -10)
            recovery_status = "WORSENED"
        elif has_crisis and recovery_status == "IMPROVED":
            recovery_status = "STEADY"

        return {
            "start_stability_score": start_score,
            "end_stability_score": end_score,
            "recovery_amount": recovery_amount,
            "recovery_status": recovery_status,
        }

    def summarize_session(
        self,
        messages: List[Dict[str, str]],
        emotion_logs: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """[POST /internal/chat/summaries v2.5.3 최종 반환]"""
        metrics = self._compute_recovery_metrics(emotion_logs)

        if not messages:
            return {
                **metrics,
                "summary": "오늘 밤은 조용히 휴식을 선택했어요.",
            }

        if not self.has_meaningful_session(emotion_logs, messages):
            return {
                **metrics,
                "summary": "가볍게 반응을 나누며 짧게 머물다 간 밤이에요.",
            }

        transcript = "\n".join(
            f"{'사용자' if m.get('role') == 'user' else '밤토리'}: {m.get('content', '')}"
            for m in messages[-30:]
        )

        prompt = f"""다음은 사용자가 취침 전 온밤(ONBAM)과 나눈 대화야.
[요약 규칙]
- 오직 '사용자'가 직접 언급한 상황과 마음만 사실대로 요약해 줘.
- '밤토리'가 혼자 추측하거나 임의로 제안한 업무·일정·서류 등은 사용자가 직접 말하지 않았다면 절대 요약에 포함하지 마.
- 부정 감정 명칭을 자극적으로 강조하지 말고, 부드러운 존댓말 1~2문장으로 담백하게 작성해 줘. (장기 기억용으로 사용자가 말한 핵심 사건 키워드는 자연스럽게 남겨줘.)

[대화 내용]
{transcript}"""

        config = types.GenerateContentConfig(
            temperature=0.25,
            max_output_tokens=200,
            response_mime_type="application/json",
            response_schema=SessionSummarySchema,
            safety_settings=self.SAFETY_SETTINGS,
        )

        try:
            response = self._call_gemini_with_retry(contents=prompt, config=config)
            summary_text = json.loads(response.text).get("summary", "").strip()
            if not summary_text:
                summary_text = "오늘 하루의 마음을 나누며 차분하게 밤을 마무리했어요."
        except Exception as e:
            print(f"⚠️ 요약 생성 실패 -> 기본 요약 반환 ({e})")
            summary_text = "오늘 하루의 마음을 나누며 차분하게 밤을 마무리했어요."

        return {
            "start_stability_score": metrics["start_stability_score"],
            "end_stability_score": metrics["end_stability_score"],
            "recovery_amount": metrics["recovery_amount"],
            "recovery_status": metrics["recovery_status"],
            "summary": summary_text,
        }
