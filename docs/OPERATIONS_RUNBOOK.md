# DineFlow AI — Operations Runbook

## 1. Startup & Shutdown
```bash
docker compose -f docker-compose.prod.yml up -d
docker compose -f docker-compose.prod.yml down
```

## 2. Health Checks
- FastAPI Liveness: `GET /api/v1/health/live` → `200 {"status": "ok"}`
- FastAPI Readiness (DB + Redis): `GET /api/v1/health/ready` → `200` or `503 {"status": "degraded"}`
- MCP Server Readiness: `GET http://mcp-server:8001/health/ready` → `200`

## 3. Database Operations & Backups
- **Migration**: `docker compose -f docker-compose.prod.yml run --rm migrate`
- **Backup**: `pg_dump -Fc "$DATABASE_URL" > backup_$(date +%Y%m%d).dump`
- **Restore (to isolated DB)**: `pg_restore --clean --if-exists -d "$RESTORE_DATABASE_URL" backup.dump`
- **Verify**: Check `restaurants`, `menus`, `menu_extraction_jobs`, `approval_requests`, `audit_logs`, and LangGraph `checkpoints`.

## 4. Redis Maintenance
- Production Redis uses `--maxmemory-policy noeviction` so ARQ job queues are never evicted.
- **Never run `FLUSHALL` or `FLUSHDB` in production** (that would drop active sessions and queued extraction jobs). Use tenant-scoped analytics key deletion (`dineflow:analytics:v1:restaurant:{id}:*`).

## 5. Incident Troubleshooting
- **Groq API Errors / Preview Model Outage**: Inspect structured JSON logs (`request_id`, `error_code`); extraction jobs preserve uploaded pages (`FAILED`/`PARTIALLY_COMPLETED`) and support retry without re-uploading. Run optional smoke test: `GROQ_API_KEY=... uv run python -m scripts.smoke_test_groq`.
- **MCP Server Unreachable**: Verify `mcp-server` container health on `backend_net`; `DineFlowMCPClient` fails closed with `SERVICE_UNAVAILABLE` rather than bypassing MCP.
- **Approval / Checkpoint Recovery**: Ensure `LANGGRAPH_CHECKPOINTER_BACKEND=postgres` and `DATABASE_URL` is reachable; interrupted `ApprovalRequest` records remain resumable via `Command(resume=...)` until `approval_expires_at`.
