<p align="center">
  <img src="apps/web/public/logo.png" alt="DineFlow AI Logo" width="84" />
</p>

# DineFlow AI

> Turn physical restaurant menus into verified live operations — built for restaurant owners and multi-location teams who want AI speed without unapproved menu changes.

🔗 **[Live Demo](https://dine-flow-three-ruby.vercel.app/)** | 🎥 **[Video Walkthrough](https://github.com/Yash990-bit/dine_flow)**

## 🎯 The Problem & Solution
* **The Problem:** Restaurant teams waste hours manually typing dishes and prices from printed menus or multi-page PDFs, and generic AI tools risk silently overwriting live menus with wrong prices or duplicate items.
* **The Solution:** DineFlow AI extracts categories, dishes, dietary labels, and prices asynchronously into a reviewable draft ledger, and gates every AI-proposed update behind an Owner-approved before/after diff.

## ✨ Key Features
* **AI Menu Digitization (Photo & PDF):** Upload menu images or multi-page PDFs; background workers extract structured dishes into a paginated review table before saving as a draft menu.
* **Human-in-the-Loop AI Assistant:** Ask the assistant to check available items, detect duplicate dishes, or propose bulk price updates—every write requires explicit Owner sign-off.
* **Multi-Restaurant Workspaces & Analytics:** Manage multiple locations (`OWNER`, `MANAGER`, `STAFF`), switch active restaurants from the sidebar, and track live menu, extraction, and approval metrics.

## 🛠️ Tech Stack
* **Frontend:** Next.js 15 (App Router), React 19, Tailwind CSS, Recharts
* **Backend:** FastAPI (Python), SQLAlchemy 2.x, LangGraph, Custom MCP Server, ARQ Worker
* **Database & Cache:** PostgreSQL 16, Redis 7
* **AI Inference:** Groq API (`qwen/qwen3.8-27b`)

## 🚀 Run Locally
1. Clone the repository and configure environment variables:
   ```bash
   git clone https://github.com/Yash990-bit/dine_flow.git
   cd dine_flow
   cp .env.example .env
   ```
2. Start PostgreSQL and Redis:
   ```bash
   docker compose up -d postgres redis
   ```
3. Start the Backend API & ARQ Extraction Worker (`services/api`):
   ```bash
   cd services/api
   uv sync --frozen
   uv run alembic upgrade head
   uv run uvicorn app.main:app --reload --port 8000
   # In a separate terminal:
   uv run arq app.workers.extraction_worker.WorkerSettings
   ```
4. Start the MCP Server (`services/mcp-server`):
   ```bash
   cd services/mcp-server
   uv sync --frozen
   uv run uvicorn app.server:app --port 8001
   ```
5. Start the Frontend (`apps/web`):
   ```bash
   cd apps/web
   pnpm install --frozen-lockfile
   pnpm dev
   ```

## 🔮 Future Roadmap
* **Streaming AI Responses (SSE):** Stream LangGraph assistant replies token-by-token in real time.
* **POS & Delivery Sync:** Push approved menu updates directly to POS systems and delivery platforms.
* **Multi-Language Menu Translation:** Auto-translate extracted dishes and descriptions for international diners.
* **End-to-End Observability:** Add OpenTelemetry tracing across Next.js, FastAPI, ARQ workers, and the MCP server.
