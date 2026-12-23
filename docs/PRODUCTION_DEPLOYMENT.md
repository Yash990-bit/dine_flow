# DineFlow AI — Production Deployment Guide

## 1. Architecture Overview
DineFlow AI deploys as 6 coordinated components:
1. `web` — Next.js App Router (`output: "standalone"`, `infra/docker/web.prod.Dockerfile`, non-root `nextjs`).
2. `api` — FastAPI (`infra/docker/api.prod.Dockerfile`, non-root `dineflow`, no `--reload`, `/api/v1/health/{live,ready}`).
3. `mcp-server` — Independent Official Python MCP SDK Streamable HTTP server (`infra/docker/mcp.prod.Dockerfile`, internal `backend_net` only).
4. `worker` — Persistent ARQ background worker (`arq app.workers.extraction_worker.WorkerSettings`) sharing private object storage.
5. `postgres` — Managed PostgreSQL 16 (or container on `backend_net`, never publicly exposed) storing application data + LangGraph `AsyncPostgresSaver` checkpoints.
6. `redis` — Private Redis 7 (`--requirepass`, `--appendonly yes`, `--maxmemory-policy noeviction`) for sessions, rate limits, analytics cache, and ARQ queues.

## 2. Hosting Requirements
Because DineFlow AI runs a **persistent ARQ worker** and an **internal Streamable HTTP MCP server**, deploy on container/VM platforms (e.g., AWS ECS/Fargate, Google Cloud Run + Compute/Worker, Railway/Fly.io/Render Docker services, or a hardened Docker host) rather than short-timeout FaaS.

## 3. Environment & Secret Setup
Populate secrets via your hosting provider's Secret Manager or CI/CD protected environment (never commit `.env` or pass secrets in `NEXT_PUBLIC_*`):
- Required: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DATABASE_URL`, `REDIS_PASSWORD`, `REDIS_URL`, `SESSION_SECRET`, `MCP_AUTH_SIGNING_KEY`, `GROQ_API_KEY`, `CORS_ORIGINS`, `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL`.
- Fixed AI model: `GROQ_CHAT_MODEL=qwen/qwen3.8-27b`, `GROQ_VISION_MODEL=qwen/qwen3.8-27b`.
- Durable checkpoints: `LANGGRAPH_CHECKPOINTER_BACKEND=postgres`.
- Storage: `MENU_STORAGE_BACKEND=s3` with `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT_URL`, and IAM credentials.

## 4. Database Provisioning, Backups & Migrations
- Configure automated daily snapshots + Point-in-Time Recovery (PITR) with encryption at rest before production cutover.
- Never run `alembic upgrade head` simultaneously from multiple API replicas. Execute the dedicated migration job:
  ```bash
  docker compose -f docker-compose.prod.yml run --rm migrate
  ```

## 5. Rollout & Rollback
1. Tag release (`git tag vX.Y.Z && git push origin vX.Y.Z`) to trigger `.github/workflows/cd.yml` (commit-SHA tagged images).
2. Run `migrate` job (`alembic upgrade head`).
3. Roll out `mcp-server`, `api`, `worker`, and `web`; verify `/api/v1/health/ready` and `/health/ready`.
4. **Rollback**: Re-deploy the previous commit-SHA image tags; avoid destructive `alembic downgrade` unless a backup snapshot has been taken.
