FROM python:3.11.9-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    OMP_NUM_THREADS=2 \
    MKL_NUM_THREADS=2 \
    OPENBLAS_NUM_THREADS=2 \
    MODEL_PATH=/app/models/intellispray_mlops_best.pth \
    API_HOST=0.0.0.0 \
    API_PORT=8000 \
    CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173 \
    LOG_LEVEL=INFO \
    LOG_DIR=/tmp/logs

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends libglib2.0-0 libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 app \
    && useradd --system --uid 10001 --gid app --home-dir /app --no-create-home app \
    && mkdir -p /app/models /app/data \
    && chown app:app /app /app/data

COPY requirements-inference.txt /app/requirements-inference.txt
RUN python -m pip install --no-cache-dir -r /app/requirements-inference.txt

COPY --chown=app:app src/ /app/src/

USER app:app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
    CMD python -c "import json,urllib.request; p=json.load(urllib.request.urlopen('http://127.0.0.1:8000/health',timeout=4)); assert p.get('status') == 'online' and p.get('model_loaded')" || exit 1

CMD ["uvicorn", "src.api:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
