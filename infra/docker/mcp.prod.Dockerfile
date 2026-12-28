FROM python:3.12-slim AS builder

WORKDIR /build
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN pip install --no-cache-dir uv

COPY services/mcp-server/pyproject.toml services/mcp-server/uv.lock* ./
RUN uv pip install --system --no-cache --prefix=/install .

FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app/services/mcp-server

RUN groupadd --gid 10001 dineflow \
    && useradd --uid 10001 --gid 10001 --shell /usr/sbin/nologin --create-home dineflow

COPY --from=builder /install /usr/local
WORKDIR /app/services/mcp-server
COPY services/mcp-server /app/services/mcp-server

USER dineflow

EXPOSE 8001

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD ["python", "-c", "import os, urllib.request; urllib.request.urlopen(f\"http://127.0.0.1:{os.environ.get('PORT', '8001')}/health/ready\")"]

CMD ["sh", "-c", "exec uvicorn app.server:app --host 0.0.0.0 --port \"${PORT:-8001}\" --no-access-log"]
