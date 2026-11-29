from fastapi.testclient import TestClient
import service


def test_preview_bootstrap_connects_browser_without_exposing_cnb_credentials(monkeypatch, tmp_path):
    monkeypatch.setenv('CNB_REPO_SLUG', 'team/cat')
    monkeypatch.setenv('CNB_TOKEN', 'private-platform-token')
    monkeypatch.setenv('MODEL_ID', 'deepseek-v4.1-flash')
    (tmp_path / 'index.html').write_text('<main>Buddy application</main>')
    app = service.create_app(None, 'browser-session')
    # Preview attachment is explicit; the Windows service never exposes bootstrap.
    attach = getattr(service, 'attach_preview', lambda *args: None)
    attach(app, tmp_path, 'browser-session')
    client = TestClient(app)
    response = client.get('/api/buddy/config')
    assert response.status_code == 200
    assert response.json() == {'baseUrl': '/v1/', 'token': 'browser-session', 'model': 'deepseek-v4.1-flash'}
    assert 'private-platform-token' not in response.text
    assert response.headers['cache-control'] == 'no-store'
    assert client.get('/', follow_redirects=False).headers['location'] == '/buddy'
    assert client.get('/buddy').text == '<main>Buddy application</main>'


def test_preview_spa_routes_preserve_api_errors_and_do_not_expose_parent_files(tmp_path):
    (tmp_path / 'index.html').write_text('<main>Buddy application</main>')
    app = service.create_app(None, 'browser-session')
    attach = getattr(service, 'attach_preview', lambda *args: None)
    attach(app, tmp_path, 'browser-session')
    client = TestClient(app)
    assert client.get('/settings/providers').text == '<main>Buddy application</main>'
    assert client.get('/v1/not-an-endpoint').status_code == 404
    assert client.get('/assets/missing.js').status_code == 404
    assert client.get('/%2e%2e/service.py').status_code == 404
