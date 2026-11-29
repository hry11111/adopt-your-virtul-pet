import io
import json
import os
import secrets
import threading
from pathlib import Path
from typing import Annotated, Literal

import httpx
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse, Response, StreamingResponse
from pydantic import BaseModel, Field


class SpeechRequest(BaseModel):
    input: str = Field(min_length=1, max_length=4000)
    voice: Literal['lively', 'quiet', 'clingy', 'tsundere', 'rational'] = 'lively'
    speed: float = Field(default=1, ge=0.5, le=2)
    model: str = 'buddy-vits'
    response_format: str = 'wav'


def chat_config():
    """Course local overrides, then CNB injected environment, then desktop provider."""
    explicit = os.getenv('BASE_URL', '').strip()
    repo = os.getenv('CNB_REPO_SLUG', '').strip('/')
    if explicit:
        endpoint = explicit.rstrip('/')
        key = os.getenv('API_KEY') or os.getenv('CNB_TOKEN', '')
    elif repo or os.getenv('CNB_TOKEN'):
        if not repo:
            raise HTTPException(503, 'CNB_REPO_SLUG is required')
        endpoint = f"{os.getenv('CNB_API_ENDPOINT', 'https://api.cnb.cool').rstrip('/')}/{repo}/-/ai-ide/v2"
        key = os.getenv('CNB_TOKEN', '')
    else:
        endpoint = os.getenv('LLM_BASE_URL', 'https://api.deepseek.com').rstrip('/')
        key = os.getenv('LLM_API_KEY', '')
    if not key:
        raise HTTPException(503, 'Configure the selected provider credential on the server')
    cnb = '/-/ai-ide/v2' in endpoint
    model = os.getenv('MODEL_ID') or ('deepseek-v4.1-flash' if cnb else os.getenv('LLM_MODEL', 'deepseek-chat'))
    return endpoint, key, model, cnb


def create_app(backend, token: str) -> FastAPI:
    app = FastAPI(docs_url=None, redoc_url=None)
    app.add_middleware(CORSMiddleware, allow_origin_regex=r'^(https?://(localhost|127\.0\.0\.1)(:\d+)?|null|app://.*)$',
                       allow_methods=['POST', 'GET'], allow_headers=['Authorization', 'Content-Type'])

    def authorize(authorization: Annotated[str | None, Header()] = None):
        if not authorization or not secrets.compare_digest(authorization, f'Bearer {token}'):
            raise HTTPException(401, 'Local companion token required')

    @app.post('/v1/audio/transcriptions', dependencies=[Depends(authorize)])
    def transcribe(file: Annotated[UploadFile, File()]):
        data = file.file.read(20_000_001)
        if len(data) > 20_000_000:
            raise HTTPException(413, 'Audio exceeds 20 MB')
        try:
            return backend.transcribe(data)
        except (ValueError, RuntimeError) as error:
            raise HTTPException(422, 'Could not decode this audio recording') from error

    @app.post('/v1/audio/speech', dependencies=[Depends(authorize)])
    def speech(request: SpeechRequest):
        return Response(backend.speak(request.input, request.voice, request.speed), media_type='audio/wav')

    @app.get('/v1/models', dependencies=[Depends(authorize)])
    def models():
        return {'object': 'list', 'data': [{'id': name, 'object': 'model', 'owned_by': 'local'}
                 for name in ['sensevoice', 'buddy-vits', chat_config()[2]]]}

    @app.post('/v1/chat/completions', dependencies=[Depends(authorize)])
    async def chat(request: dict):
        endpoint, key, model, cnb = chat_config()
        downstream_stream = bool(request.get('stream'))
        request = {**request, 'model': model}
        if cnb:
            request['stream'] = True
        client = httpx.AsyncClient(timeout=90)
        try:
            response = await client.send(client.build_request('POST', f'{endpoint}/chat/completions',
                headers={'Authorization': f'Bearer {key}'}, json=request), stream=True)
            if response.status_code >= 400:
                await response.aclose()
                await client.aclose()
                raise HTTPException(502, f'Chat provider returned HTTP {response.status_code}')
        except httpx.HTTPError as error:
            await client.aclose()
            raise HTTPException(502, 'Chat provider connection failed') from error

        if cnb and not downstream_stream:
            parts = []
            reply_id = 'buddy-cnb'
            try:
                async for line in response.aiter_lines():
                    if not line.startswith('data:'):
                        continue
                    payload = line[5:].strip()
                    if payload == '[DONE]':
                        break
                    chunk = json.loads(payload)
                    if 'error' in chunk:
                        raise HTTPException(502, 'CNB returned a stream error')
                    reply_id = chunk.get('id', reply_id)
                    for choice in chunk.get('choices', []):
                        if choice.get('index', 0) == 0:
                            parts.append(choice.get('delta', {}).get('content') or '')
                return {'id': reply_id, 'object': 'chat.completion', 'model': model,
                        'choices': [{'index': 0, 'message': {'role': 'assistant', 'content': ''.join(parts)}, 'finish_reason': 'stop'}]}
            except (httpx.HTTPError, ValueError) as error:
                raise HTTPException(502, 'Could not read CNB response') from error
            finally:
                await response.aclose()
                await client.aclose()

        async def chunks():
            try:
                async for chunk in response.aiter_bytes():
                    yield chunk
            finally:
                await response.aclose()
                await client.aclose()
        return StreamingResponse(chunks(), media_type='text/event-stream' if request.get('stream') else 'application/json')

    return app


def attach_preview(app: FastAPI, directory: Path, token: str):
    root = directory.resolve()

    @app.get('/api/buddy/config')
    def browser_config():
        return JSONResponse({'baseUrl': '/v1/', 'token': token, 'model': chat_config()[2]},
                            headers={'Cache-Control': 'no-store'})

    @app.get('/')
    def home():
        return RedirectResponse('/buddy')

    @app.get('/{path:path}')
    def frontend(path: str):
        target = (root / path).resolve()
        if not target.is_relative_to(root) or path.startswith(('v1/', 'api/')):
            raise HTTPException(404)
        if target.is_file():
            return FileResponse(target)
        if path == 'buddy' or path == 'settings' or path.startswith('settings/'):
            return FileResponse(root / 'index.html')
        raise HTTPException(404)


class SherpaAudio:
    """Model calls follow sherpa-onnx's published offline Python examples."""

    def __init__(self, models: Path):
        import sherpa_onnx
        self.sherpa = sherpa_onnx
        self.lock = threading.Lock()
        asr = models / 'sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17'
        tts = models / 'sherpa-onnx-vits-zh-ll'
        self.recognizer = sherpa_onnx.OfflineRecognizer.from_sense_voice(
            model=str(asr / 'model.int8.onnx'), tokens=str(asr / 'tokens.txt'),
            num_threads=2, use_itn=True, debug=False,
        )
        self.tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(
            model=sherpa_onnx.OfflineTtsModelConfig(
                vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=str(tts / 'model.onnx'),
                    lexicon=str(tts / 'lexicon.txt'), tokens=str(tts / 'tokens.txt')),
                num_threads=2, debug=False,
            ),
            rule_fsts=','.join(str(tts / name) for name in ['phone.fst', 'date.fst', 'number.fst']),
        ))

    def transcribe(self, data: bytes):
        import soundfile as sf
        samples, rate = sf.read(io.BytesIO(data), dtype='float32', always_2d=True)
        if len(samples) > rate * 120:
            raise ValueError('Recording exceeds two minutes')
        with self.lock:
            stream = self.recognizer.create_stream()
            stream.accept_waveform(rate, samples.mean(axis=1))
            self.recognizer.decode_stream(stream)
            result = stream.result
            return {'text': result.text, 'emotion': getattr(result, 'emotion', ''), 'language': getattr(result, 'lang', '')}

    def speak(self, text: str, voice: str, speed: float):
        import soundfile as sf
        speaker = {'lively': 2, 'quiet': 0, 'clingy': 2, 'tsundere': 1, 'rational': 4}[voice]
        with self.lock:
            config = self.sherpa.GenerationConfig()
            config.sid = speaker
            config.speed = speed
            audio = self.tts.generate(text, config)
        output = io.BytesIO()
        sf.write(output, audio.samples, audio.sample_rate, format='WAV', subtype='PCM_16')
        return output.getvalue()


if __name__ == '__main__':
    import argparse
    import json
    import uvicorn
    parser = argparse.ArgumentParser()
    parser.add_argument('--models', type=Path, required=True)
    parser.add_argument('--config', type=Path)
    parser.add_argument('--web', type=Path, help='Enable CNB browser preview with same-origin APIs')
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int)
    args = parser.parse_args()
    if not args.config and not args.web:
        parser.error('Desktop requires --config; CNB preview requires --web')
    config = json.loads(args.config.read_text(encoding='utf-8-sig')) if args.config else {'token': secrets.token_urlsafe(32), 'port': int(os.getenv('PORT', '8686'))}
    app = create_app(SherpaAudio(args.models), config['token'])
    if args.web:
        attach_preview(app, args.web, config['token'])
    uvicorn.run(app, host=args.host, port=args.port or config['port'], log_level='warning', access_log=False)
