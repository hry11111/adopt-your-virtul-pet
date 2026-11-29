import io
import json
import wave
import threading

import httpx
import pytest

from launcher import run_companion


class Audio:
    def speak(self, text, voice, speed):
        output = io.BytesIO()
        with wave.open(output, 'wb') as audio:
            audio.setnchannels(1)
            audio.setsampwidth(2)
            audio.setframerate(16000)
            audio.writeframes(b'\0\0' * 400)
        return output.getvalue()


def test_launcher_supplies_private_service_and_keeps_it_available_until_ui_exits(tmp_path, monkeypatch):
    monkeypatch.setenv('LLM_API_KEY', 'private-parent-key')
    calls = []
    def run_ui(executable, env):
        config = json.loads(env['BUDDY_RUNTIME_CONFIG'])
        assert 'private-parent-key' not in env['BUDDY_RUNTIME_CONFIG']
        assert 'LLM_API_KEY' not in env
        assert env['AIRI_DISTRIBUTION'] == 'nix'
        with httpx.Client(trust_env=False) as client:
            response = client.post(f"http://127.0.0.1:{config['port']}/v1/audio/speech",
                headers={'Authorization': f"Bearer {config['token']}"},
                json={'input': '你好', 'voice': 'quiet'})
        with wave.open(io.BytesIO(response.content)) as audio:
            assert audio.getnframes() == 400
        calls.append(executable)
        return 7
    assert run_companion(tmp_path, Audio(), run_ui) == 7
    assert calls == [tmp_path / 'app' / 'BuddyApp.exe']


def test_launcher_releases_service_if_ui_fails(tmp_path):
    def fail(executable, env):
        raise RuntimeError('UI failed')
    with pytest.raises(RuntimeError, match='UI failed'):
        run_companion(tmp_path, Audio(), fail)
    assert not any(thread.name == 'BuddyLocalService' for thread in threading.enumerate())
