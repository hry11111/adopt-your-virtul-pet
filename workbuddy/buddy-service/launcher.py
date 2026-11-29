from pathlib import Path
import json
import os
import secrets
import socket
import subprocess
import sys
import threading

import uvicorn

from service import SherpaAudio, create_app


def run_companion(root: Path, backend, run_ui):
    token = secrets.token_urlsafe(32)
    ready = threading.Event()
    errors = []

    class Server(uvicorn.Server):
        async def startup(self, sockets=None):
            await super().startup(sockets)
            ready.set()

    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.bind(('127.0.0.1', 0))
        port = listener.getsockname()[1]
        server = Server(uvicorn.Config(create_app(backend, token), log_config=None, access_log=False))
        def serve():
            try:
                server.run(sockets=[listener])
            except BaseException as error:
                errors.append(error)
                ready.set()
        worker = threading.Thread(target=serve, name='BuddyLocalService', daemon=True)
        worker.start()
        try:
            if not ready.wait(20) or errors or not server.started:
                raise RuntimeError('Local speech service could not start')
            child_env = dict(os.environ)
            # Only the Python service uses remote provider credentials.
            for key in ['LLM_API_KEY', 'API_KEY', 'CNB_TOKEN', 'DATAEYES_API_KEY', 'BUDDY_CONFIG']:
                child_env.pop(key, None)
            child_env['BUDDY_RUNTIME_CONFIG'] = json.dumps({'port': port, 'token': token,
                'model': os.getenv('MODEL_ID') or ('deepseek-v4.1-flash' if os.getenv('CNB_REPO_SLUG') or '/-/ai-ide/v2' in os.getenv('BASE_URL', '') else os.getenv('LLM_MODEL', 'deepseek-chat'))})
            # Use AIRI's existing external-distribution switch to disable upstream updates.
            child_env['AIRI_DISTRIBUTION'] = 'nix'
            child_env.pop('APP_REMOTE_DEBUG', None)
            return run_ui(root / 'app' / 'BuddyApp.exe', child_env)
        finally:
            server.should_exit = True
            worker.join(timeout=10)
            if worker.is_alive():
                server.force_exit = True
                worker.join(timeout=2)


def main():
    root = Path(sys.executable).parent if getattr(sys, 'frozen', False) else Path(__file__).resolve().parent
    try:
        backend = SherpaAudio(root / 'models')
        return run_companion(root, backend, lambda exe, env: subprocess.run([str(exe)], env=env, cwd=root).returncode)
    except Exception as error:
        import tkinter
        from tkinter import messagebox
        window = tkinter.Tk()
        window.withdraw()
        messagebox.showerror('Buddy 启动失败', f'猫猫没有成功启动。请保留 app、models 和 _internal 文件夹。\n\n{type(error).__name__}: {error}')
        window.destroy()
        return 1


if __name__ == '__main__':
    sys.exit(main())
