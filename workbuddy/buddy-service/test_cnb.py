import json

import httpx
from fastapi.testclient import TestClient

import service


def setup_cloud(monkeypatch):
    for name in ['BASE_URL', 'API_KEY', 'MODEL_ID', 'CNB_API_ENDPOINT', 'CNB_REPO_SLUG', 'CNB_TOKEN']:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv('CNB_REPO_SLUG', 'team/buddy')
    monkeypatch.setenv('CNB_TOKEN', 'cloud-secret')
    monkeypatch.setenv('MODEL_ID', 'deepseek-v4.1-flash')
    calls = []
    def respond(request):
        calls.append(request)
        chunks = [dict(id='reply', choices=[dict(delta=dict(content=text))]) for text in ['我在', '这里陪你']]
        body = ''.join('data: ' + json.dumps(chunk, ensure_ascii=False) + '\n\n' for chunk in chunks)
        return httpx.Response(200, text=body + 'data: [DONE]\n\n', headers={'content-type': 'text/event-stream'})
    original = httpx.AsyncClient
    monkeypatch.setattr(service.httpx, 'AsyncClient', lambda **kwargs: original(transport=httpx.MockTransport(respond), **kwargs))
    return TestClient(service.create_app(None, 'local-token')), calls


def test_cloud_chat_uses_injected_cnb_repo_token_and_stream(monkeypatch):
    client, calls = setup_cloud(monkeypatch)
    response = client.post('/v1/chat/completions', headers={'Authorization': 'Bearer local-token'},
                           json={'model': 'old-desktop-model', 'messages': [{'role': 'user', 'content': '陪陪我'}], 'stream': True})
    assert response.status_code == 200
    assert str(calls[0].url) == 'https://api.cnb.cool/team/buddy/-/ai-ide/v2/chat/completions'
    assert calls[0].headers['authorization'] == 'Bearer cloud-secret'
    sent = json.loads(calls[0].content)
    assert sent['model'] == 'deepseek-v4.1-flash'
    assert sent['stream'] is True
    assert '这里陪你' in response.text
    assert 'cloud-secret' not in response.text


def test_nonstream_consumer_gets_collected_cnb_stream(monkeypatch):
    client, calls = setup_cloud(monkeypatch)
    response = client.post('/v1/chat/completions', headers={'Authorization': 'Bearer local-token'},
                           json={'messages': [{'role': 'user', 'content': '你好'}], 'stream': False})
    assert response.status_code == 200
    assert response.json()['choices'][0]['message']['content'] == '我在这里陪你'
    assert json.loads(calls[0].content)['stream'] is True


def test_local_cnb_configuration_overrides_injected_cloud(monkeypatch):
    client, calls = setup_cloud(monkeypatch)
    monkeypatch.setenv('BASE_URL', 'https://api.cnb.cool/local/cat/-/ai-ide/v2/')
    monkeypatch.setenv('API_KEY', 'local-cnb-secret')
    response = client.post('/v1/chat/completions', headers={'Authorization': 'Bearer local-token'},
                           json={'messages': [{'role': 'user', 'content': '你好'}], 'stream': True})
    assert response.status_code == 200
    assert str(calls[0].url) == 'https://api.cnb.cool/local/cat/-/ai-ide/v2/chat/completions'
    assert calls[0].headers['authorization'] == 'Bearer local-cnb-secret'


def test_incomplete_cnb_configuration_does_not_send_other_provider_key(monkeypatch):
    client, calls = setup_cloud(monkeypatch)
    monkeypatch.delenv('CNB_TOKEN')
    response = client.post('/v1/chat/completions', headers={'Authorization': 'Bearer local-token'},
                           json={'messages': [{'role': 'user', 'content': '你好'}], 'stream': True})
    assert response.status_code == 503
    assert calls == []
