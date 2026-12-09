import unittest
from types import SimpleNamespace
from unittest.mock import patch

import torch
from fastapi.testclient import TestClient

from app.chatbot_engine import EmotionAnalyzer, OnbamChatbot
from app.main import app


class ChatbotV2Tests(unittest.TestCase):
    def setUp(self):
        self.bot = OnbamChatbot.__new__(OnbamChatbot)
        self.bot.analyzer = SimpleNamespace(
            compute_sleep_stability_score=EmotionAnalyzer.compute_sleep_stability_score,
        )
        self.bot.model_name = "test-model"
        self.bot.max_history_messages = 40
        self.bot.client = SimpleNamespace(models=SimpleNamespace(
            generate_content_stream=lambda **_kwargs: [SimpleNamespace(text="안녕"), SimpleNamespace(text="하세요")],
        ))
        self.bot._call_gemini_with_retry = lambda **_kwargs: SimpleNamespace(text="안녕하세요")

    def test_wake_up_analysis_preserves_reply_contract(self):
        analysis = EmotionAnalyzer.__new__(EmotionAnalyzer).analyze("잠이 다 깼어")
        self.assertTrue(analysis["is_wake_up"])
        result = self.bot.generate_reply("잠이 깼어", emotion_result=analysis)
        self.assertEqual(result["reply"], "안녕하세요")
        self.assertIn("emotion_analysis", result)
        self.assertIn("consecutive_low_turns", result)

    def test_summary_response_keeps_backend_fields(self):
        result = self.bot.summarize_session([], [])
        for field in ("summary", "start_stability_score", "end_stability_score", "recovery_amount", "recovery_status"):
            self.assertIn(field, result)

    def test_streaming_callback_remains_available(self):
        chunks = []
        analysis = EmotionAnalyzer._build_neutral_result("재밌는 이야기 해줘")
        result = self.bot.generate_reply("재밌는 이야기 해줘", emotion_result=analysis, on_chunk=chunks.append)
        self.assertEqual(chunks, ["안녕", "하세요"])
        self.assertEqual(result["reply"], "안녕하세요")

    def test_rest_offer_needs_current_stability_and_respects_conversation(self):
        analysis = EmotionAnalyzer._build_neutral_result("맞아 참 좋은 일이지")
        analysis["sleep_stability_score"] = 80
        state = {"emotion_result": analysis, "recent_stability_scores": [70, 79]}
        for message in ("그 일 때문에 더 이야기하고 싶어", "너라면 어떨 것 같아?", "근데 내일 일이 걱정돼"):
            with self.subTest(message=message):
                continuing = self.bot.generate_reply(message, **state)
                self.assertFalse(continuing["suggest_rest_mode"])
                self.assertEqual(continuing["recent_stability_scores"], [70, 79, 80])

        chunks = []
        self.bot.client.models.generate_content_stream = lambda **_kwargs: [
            SimpleNamespace(text="킬리언 머피 연기의 여운을 남겨두고 잠깐 쉬어가도 좋겠다."),
            SimpleNamespace(text=" 어떤 장면이 특히 멋있었어?"),
        ]
        offered = self.bot.generate_reply(
            "맞아 참 좋은 일이지", **state, voice_rest_confirmation=True, on_chunk=chunks.append,
        )
        self.assertEqual(offered["rest_reason"], "STABLE_REST_OFFER")
        self.assertTrue(offered["rest_confirmation_requested"])
        self.assertEqual("".join(chunks), offered["reply"])
        self.assertEqual(offered["reply"], "킬리언 머피 연기의 여운을 남겨두고 잠깐 쉬어가도 좋겠다. 지금 휴식 모드를 켜줄까?")

        repeated = self.bot.generate_reply("맞아 참 좋은 일이지", **state, rest_offer_shown=True)
        self.assertFalse(repeated["suggest_rest_mode"])
        below_threshold = self.bot.generate_reply(
            "맞아 참 좋은 일이지", emotion_result={**analysis, "sleep_stability_score": 74},
            recent_stability_scores=[79, 80],
        )
        self.assertFalse(below_threshold["suggest_rest_mode"])
        requested = self.bot.generate_reply(
            "그래 이제 좀 쉬고 싶네", emotion_result=analysis, rest_offer_shown=True,
            voice_rest_confirmation=True,
        )
        self.assertTrue(requested["rest_confirmation_requested"])
        self.assertEqual(requested["reply"], "지금 휴식 모드를 켜줄까?")

    def test_calm_and_excited_joy_have_different_arousal(self):
        analyzer = EmotionAnalyzer.__new__(EmotionAnalyzer)
        analyzer.device = torch.device("cpu")
        tokens = torch.tensor([[1]])
        analyzer.tokenizer = lambda *_args, **_kwargs: {"input_ids": tokens, "attention_mask": tokens}
        logits = torch.tensor([[6.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]])
        analyzer.model = lambda *_args, **_kwargs: SimpleNamespace(logits=logits)
        analyzer.model.config = SimpleNamespace(num_labels=7)

        calm = analyzer.analyze("맞아 참 좋은 일이지")
        excited = analyzer.analyze("너무 신나서 심장이 뛰어!")
        self.assertEqual(calm["major_emotions"], ["기쁨"])
        self.assertEqual(excited["major_emotions"], ["기쁨"])
        self.assertEqual(calm["probabilities"], excited["probabilities"])
        self.assertGreaterEqual(calm["sleep_stability_score"], 75)
        self.assertLess(excited["sleep_stability_score"], 75)

    def test_http_reply_stream_and_summary_contracts(self):
        self.bot.analyzer.analyze = lambda text: EmotionAnalyzer._build_neutral_result(text)
        with patch("app.main.get_model") as load_model, patch("app.chat.get_chatbot", return_value=self.bot), TestClient(app) as client:
            load_model.assert_called_once_with()
            reply = client.post("/chat/reply", json={"user_message": "안녕"})
            self.assertEqual(reply.status_code, 200)
            self.assertIn("emotion_analysis", reply.json())

            stream = client.post("/chat/reply/stream", json={"user_message": "안녕"})
            self.assertEqual(stream.status_code, 200)
            self.assertIn('"type": "delta"', stream.text)
            self.assertIn('"type": "final"', stream.text)

            summary = client.post("/chat/summarize", json={"messages": [], "emotion_logs": []})
            self.assertEqual(summary.status_code, 200)
            self.assertIn("recovery_status", summary.json())

        load_model.assert_called_once_with()


if __name__ == "__main__":
    unittest.main()
