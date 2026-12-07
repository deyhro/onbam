import unittest
from types import SimpleNamespace
from unittest.mock import patch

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
