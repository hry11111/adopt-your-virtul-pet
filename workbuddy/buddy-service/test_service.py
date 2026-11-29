import io
import wave

from fastapi.testclient import TestClient

from service import create_app


def wav_bytes():
    output = io.BytesIO()
    with wave.open(output, 'wb') as audio:
        audio.setnchannels(1)
        audio.setsampwidth(2)
        audio.setframerate(16000)
        audio.writeframes(b'\0\0' * 1600)
    return output.getvalue()


class AudioEngine:
    def __init__(self):
        self.speech_calls = []
        self.transcripts = []

    def transcribe(self, data):
        self.transcripts.append(data)
        return {'text': '今天很开心', 'emotion': 'HAPPY', 'language': 'zh'}

    def speak(self, text, voice, speed):
        self.speech_calls.append((text, voice, speed))
        return wav_bytes()


def test_transcribes_uploaded_audio_with_raw_voice_cue():
    engine = AudioEngine()
    client = TestClient(create_app(engine, 'local-token'))
    data = wav_bytes()
    response = client.post('/v1/audio/transcriptions', headers={'Authorization': 'Bearer local-token'},
                           files={'file': ('speech.wav', data, 'audio/wav')}, data={'model': 'sensevoice'})
    assert response.status_code == 200
    assert response.json() == {'text': '今天很开心', 'emotion': 'HAPPY', 'language': 'zh'}
    assert engine.transcripts == [data]


def test_voice_and_speed_reach_synthesis_and_return_playable_wave():
    engine = AudioEngine()
    client = TestClient(create_app(engine, 'local-token'))
    response = client.post('/v1/audio/speech', headers={'Authorization': 'Bearer local-token'},
                           json={'model': 'buddy-vits', 'input': '我在这里', 'voice': 'quiet', 'speed': 0.85})
    assert response.status_code == 200
    assert engine.speech_calls == [('我在这里', 'quiet', 0.85)]
    with wave.open(io.BytesIO(response.content)) as audio:
        assert audio.getnframes() == 1600


def test_rejects_unauthorized_requests_without_running_model():
    engine = AudioEngine()
    client = TestClient(create_app(engine, 'local-token'))
    response = client.post('/v1/audio/speech', json={'input': '不应发声', 'voice': 'lively'})
    assert response.status_code == 401
    assert engine.speech_calls == []


def test_rejects_out_of_range_speech_speed():
    engine = AudioEngine()
    client = TestClient(create_app(engine, 'local-token'))
    response = client.post('/v1/audio/speech', headers={'Authorization': 'Bearer local-token'},
                           json={'input': '你好', 'voice': 'quiet', 'speed': 40})
    assert response.status_code == 422
    assert engine.speech_calls == []
