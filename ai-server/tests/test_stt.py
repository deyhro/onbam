"""Exercise the upload contract without downloading model weights."""

import asyncio
from io import BytesIO
import unittest
from unittest.mock import patch
import wave

from fastapi import HTTPException, UploadFile
from starlette.datastructures import Headers

from app.stt import transcribe_utterance


def upload(data: bytes, content_type: str = "audio/wav") -> UploadFile:
    return UploadFile(
        file=BytesIO(data),
        filename="utterance.wav",
        headers=Headers({"content-type": content_type}),
    )


def silent_wav() -> bytes:
    output = BytesIO()
    with wave.open(output, "wb") as wav:
        wav.setnchannels(1)
        wav.setsampwidth(2)
        wav.setframerate(16000)
        wav.writeframes(b"\0\0" * 1600)
    return output.getvalue()


class SttUploadTests(unittest.TestCase):
    def test_valid_wav_reaches_transcriber(self):
        audio = silent_wav()
        with patch("app.stt.transcribe", return_value={"text": "안녕하세요"}) as transcribe:
            result = asyncio.run(transcribe_utterance(upload(audio)))
        self.assertEqual(result, {"text": "안녕하세요"})
        transcribe.assert_called_once_with(audio)

    def test_invalid_wav_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            asyncio.run(transcribe_utterance(upload(b"not a wave")))
        self.assertEqual(error.exception.status_code, 422)

    def test_unsupported_media_type_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            asyncio.run(transcribe_utterance(upload(silent_wav(), "audio/webm")))
        self.assertEqual(error.exception.status_code, 415)


if __name__ == "__main__":
    unittest.main()
