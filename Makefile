.PHONY: up down migrate test-api test-web lint-web typecheck-web

up:
	docker compose up --build -d

down:
	docker compose down

migrate:
	cd services/api && uv run alembic upgrade head

test-api:
	cd services/api && uv run pytest -v

test-web:
	cd apps/web && pnpm test

lint-web:
	cd apps/web && pnpm lint

typecheck-web:
	cd apps/web && pnpm typecheck
