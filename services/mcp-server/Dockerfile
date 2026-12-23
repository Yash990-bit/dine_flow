FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN pip install --no-cache-dir uv

COPY services/mcp-server/pyproject.toml ./services/mcp-server/pyproject.toml
RUN uv pip install --system --no-cache -r services/mcp-server/pyproject.toml

COPY services/mcp-server ./services/mcp-server

WORKDIR /app/services/mcp-server

EXPOSE 8001

CMD ["uvicorn", "app.server:app", "--host", "0.0.0.0", "--port", "8001"]
