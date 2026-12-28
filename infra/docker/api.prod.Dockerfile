FROM python:3.12-slim AS builder

WORKDIR /build
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN pip install --no-cache-dir uv

COPY services/api/pyproject.toml services/api/uv.lock ./
RUN uv export --frozen --no-dev --no-hashes -o requirements.txt \
    && uv pip install --system --no-cache --prefix=/install -r requirements.txt

FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/services/api

RUN groupadd --gid 10001 dineflow \
    && useradd --uid 10001 --gid 10001 --shell /usr/sbin/nologin --create-home dineflow

COPY --from=builder /install /usr/local
WORKDIR /app/services/api
COPY services/api /app/services/api

RUN mkdir -p /app/storage/uploads /tmp && chown -R dineflow:dineflow /app/storage /tmp

USER dineflow

EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
    CMD ["python", "-c", "import os, urllib.request; urllib.request.urlopen(f\"http://127.0.0.1:{os.environ.get('PORT', '8000')}/api/v1/health/ready\")"]

CMD ["sh", "-c", "if [ \"${RUN_EMBEDDED_WORKER:-false}\" = \"true\" ]; then arq app.workers.extraction_worker.WorkerSettings & fi; exec uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-8000}\" --workers \"${UVICORN_WORKERS:-1}\" --no-access-log"]
