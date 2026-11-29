FROM python:3.12-slim-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 libsndfile1 curl ca-certificates bzip2 && rm -rf /var/lib/apt/lists/*
COPY buddy-service/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
RUN mkdir /models && curl -fL --retry 3 https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2 | tar -xj -C /models
RUN curl -fL --retry 3 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-vits-zh-ll.tar.bz2 | tar -xj -C /models
COPY buddy-service/service.py ./service.py
COPY submission/web-preview.part* /tmp/
RUN mkdir -p /app/web && cat /tmp/web-preview.part* | tar -xz -C /app/web && rm /tmp/web-preview.part*
ENV PORT=8686
EXPOSE 8686
CMD ["python", "service.py", "--models", "/models", "--web", "/app/web", "--host", "0.0.0.0"]
