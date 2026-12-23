# DineFlow AI — Agentic AI (LangGraph) & MCP Architecture

## 1. Architectural Distinction: Groq Tool Calling vs. MCP vs. LangGraph

| Component | Responsibility |
| :--- | :--- |
| **Groq Tool Calling (`qwen/qwen3.8-27b`)** | Allows the LLM to emit structured tool-call requests (`name` + JSON `arguments`) during reasoning. The model never executes code directly. |
| **MCP (Model Context Protocol)** | Standardizes how tools, schemas, and context are exposed by `services/mcp-server` over **Streamable HTTP** and discovered/invoked by an MCP client. |
| **LangGraph** | Orchestrates the stateful multi-step workflow graph, conditional routing, PostgreSQL checkpointing, and human-in-the-loop `interrupt()` / resume lifecycle. |
| **FastAPI / Shared Domain Services** | Remains the sole authority for authentication, RBAC, tenant isolation, validation, and PostgreSQL execution. |

---

## 2. LangGraph Workflow Architecture

```mermaid
flowchart TD
    Start([User Request]) --> AuthLoader["authentication_context_loader"]
    AuthLoader --> RestLoader["restaurant_context_loader"]
    RestLoader --> Classifier["request_classifier"]

    Classifier -->|Menu Digitization / Compare| UploadVerify["upload_verifier"]
    Classifier -->|Read / Analytics / Q&A| ReadOrch["MCP Read Tool Orchestration"]
    Classifier -->|Menu Mutation Request| ExistingMenu

    UploadVerify --> Extraction["menu_extraction (Groq Vision qwen/qwen3.8-27b)"]
    Extraction --> ExistingMenu["existing_menu_retrieval (MCP: get_existing_menu)"]
    ExistingMenu --> DupDetect["duplicate_detection (MCP: check_duplicate_items)"]
    DupDetect --> CatOrg["category_organizer"]
    CatOrg --> DraftBuild["draft_builder"]
    DraftBuild --> Validator["data_validator"]

    Validator -->|Validation Errors| ResponseGen["response_generator"]
    Validator -->|Valid Write Proposal| HumanApproval["human_approval (LangGraph interrupt)"]

    HumanApproval -->|Approved| ApprovedExec["approved_execution (MCP / Service + AuditLog)"]
    HumanApproval -->|Rejected| ResponseGen
    ApprovedExec --> ResponseGen
    ReadOrch --> ResponseGen
    ResponseGen --> End([Concise Execution Summary])
```

### Node Responsibilities
1. `authentication_context_loader`: Validates server-issued user identity and mints a short-lived scoped MCP auth context.
2. `restaurant_context_loader`: Verifies active `RestaurantMembership` and loads restaurant currency/settings.
3. `request_classifier`: Classifies user intent (`digitize_and_compare`, `analytics_query`, `menu_lookup`, `menu_mutation`, `unsupported`).
4. `upload_verifier`: Verifies `uploaded_file_id` / `extraction_job_id` belongs to `restaurant_id`.
5. `menu_extraction`: Invokes Groq Vision (`qwen/qwen3.8-27b`) via centralized `GroqProvider` and validates Pydantic output.
6. `existing_menu_retrieval`: Calls MCP `get_existing_menu` to fetch current restaurant categories and items.
7. `duplicate_detection`: Calls MCP `check_duplicate_items` (exact + normalized fuzzy matching) to flag potential duplicates.
8. `category_organizer`: Aligns extracted categories with existing restaurant categories and suggests clean grouping.
9. `draft_builder`: Constructs structured `proposed_changes` (create/update/skip counts and item payloads).
10. `data_validator`: Checks missing prices (`null`), duplicate names, currency mismatches, and Pydantic constraints.
11. `human_approval`: Persists an `ApprovalRequest` (`PENDING`) and invokes LangGraph `interrupt()`—halting execution until an authorized `OWNER`/`MANAGER` explicitly approves or rejects.
12. `approved_execution`: Executes approved writes transactionally via shared domain services and writes an `AuditLog` entry.
13. `response_generator`: Produces a concise, user-facing summary with zero hidden chain-of-thought.

---

## 3. Typed Agent State Schema

```python
class AgentState(TypedDict):
    user_id: UUID
    restaurant_id: UUID
    user_role: Literal["OWNER", "MANAGER", "STAFF"]
    conversation_id: UUID
    request_id: UUID
    uploaded_file_id: UUID | None
    user_request: str
    intent: str | None
    extraction_results: MenuExtractionDraft | None
    existing_menu_items: list[MenuItemSummary]
    duplicate_candidates: list[DuplicateCandidate]
    proposed_changes: ProposedMenuChanges | None
    validation_errors: list[ValidationWarning]
    approval_request_id: UUID | None
    approval_status: Literal["PENDING", "APPROVED", "REJECTED"] | None
    execution_results: ExecutionSummary | None
    workflow_status: Literal["RUNNING", "AWAITING_APPROVAL", "COMPLETED", "FAILED"]
    messages: Annotated[list[AnyMessage], add_messages]
```

---

## 4. Checkpointing, Human-in-the-Loop & Failure Recovery

- **Checkpointing**: Uses `langgraph-checkpoint-postgres` (`AsyncPostgresSaver`) keyed by `AgentConversation.thread_id`.
- **Human-in-the-Loop**: The model **cannot** approve its own changes. `human_approval` emits an `ApprovalRequest` row in PostgreSQL and suspends the graph. Only a separate authenticated FastAPI `POST /api/v1/approvals/{id}/decision` request from an `OWNER` or `MANAGER` resumes the graph via `Command(resume=...)`.
- **Failure Recovery**: Transient Groq timeouts/429s retry with bounded exponential backoff; if a node fails mid-workflow, `AgentExecution.status` is marked `FAILED` with `error_code` while the last valid checkpoint remains inspectable.

---

## 5. MCP Server & Client Architecture

- **MCP Server (`services/mcp-server`)**: Built with the official Python MCP SDK (`mcp`) exposing a **Streamable HTTP** endpoint (`/mcp`).
- **MCP Client (`services/agent`)**: Connects to the MCP Server over Streamable HTTP using the official MCP client / `langchain-mcp-adapters`, dynamically discovering tools and converting them into LangGraph-compatible structured tools.
- **Shared Services Rule**: MCP tool handlers validate inputs with Pydantic, verify the propagated auth context, and call `services/api/app/services/*`. Zero duplicated SQL.

### Secure Identity Propagation (Never Trust Model-Supplied `restaurant_id`)
1. FastAPI authenticates the user's `HttpOnly` session and verifies `RestaurantMembership` for the active `restaurant_id`.
2. FastAPI mints a short-lived (e.g., 5-minute TTL), HMAC-SHA256-signed **Scoped Context Token** containing `{ user_id, restaurant_id, role, request_id }`.
3. The MCP Client attaches this token in the `Authorization: Bearer <scoped_token>` header on Streamable HTTP requests.
4. The MCP Server verifies the signature and extracts `user_id`, `restaurant_id`, and `role` from the verified token—**ignoring or rejecting any mismatched `restaurant_id` supplied by the LLM**.

---

## 6. Complete MCP Tool Catalogue (15 Tools)

All tools return structured JSON and safe error codes (`UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `INTERNAL_ERROR`).

### Restaurant Tools

| Tool Name | R/W | Approval | Description & AuthZ | Inputs (Required / Optional) | Output Schema |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `get_restaurant` | Read | No | Fetch active restaurant profile (`OWNER`, `MANAGER`, `STAFF`). | Opt: `include_settings: bool` | `{ id, name, cuisine_type, currency, timezone, is_active }` |
| `list_restaurants` | Read | No | List restaurants the authenticated user belongs to (`OWNER`, `MANAGER`, `STAFF`). | Opt: `is_active: bool` | `{ restaurants: [{ id, name, role, currency }] }` |
| `update_restaurant_details` | Write | Yes (or direct `OWNER` action) | Propose/update restaurant name, phone, address, cuisine (`OWNER` only). | Opt: `name, phone, email, cuisine_type, address_line1, city, timezone` | `{ updated_fields: list[str], restaurant }` |

### Menu Tools

| Tool Name | R/W | Approval | Description & AuthZ | Inputs (Required / Optional) | Output Schema |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `get_existing_menu` | Read | No | Retrieve menus, categories, and items for the active restaurant (`OWNER`, `MANAGER`, `STAFF`). | Opt: `menu_id: UUID, include_unavailable: bool` | `{ menus: [{ id, name, categories: [...] }] }` |
| `search_menu_items` | Read | No | Search items by keyword/category/availability (`OWNER`, `MANAGER`, `STAFF`). | Req: `query: str` / Opt: `category_id: UUID, is_available: bool, limit: int (<=50)` | `{ items: [...], total: int }` |
| `get_menu_categories` | Read | No | List categories and item counts (`OWNER`, `MANAGER`, `STAFF`). | Opt: `menu_id: UUID` | `{ categories: [{ id, name, sort_order, item_count }] }` |
| `check_duplicate_items` | Read | No | Compare candidate item names against existing restaurant items (`OWNER`, `MANAGER`). | Req: `candidate_names: list[str]` / Opt: `menu_id: UUID` | `{ duplicates: [{ candidate, existing_item_id, existing_name, match_type }] }` |
| `create_menu_draft` | Write | Yes | Persist a validated menu draft / approval proposal (`OWNER`, `MANAGER`). | Req: `target_menu_name: str, categories: list[CategoryDraft]` | `{ approval_request_id, item_count, warnings }` |
| `update_menu_item` | Write | Yes (if agent-initiated; `STAFF` restricted to `is_available`) | Update item fields (`OWNER`, `MANAGER`; `STAFF` only `is_available`). | Req: `item_id: UUID` / Opt: `name, description, price_cents, is_available, dietary_label` | `{ item_id, updated_fields }` |
| `get_menu_item_details` | Read | No | Fetch full item details and variants (`OWNER`, `MANAGER`, `STAFF`). | Req: `item_id: UUID` | `{ id, name, description, price_cents, dietary_label, variants: [...] }` |
| `get_menu_summary` | Read | No | Concise summary of menus, item counts, and missing-price items (`OWNER`, `MANAGER`, `STAFF`). | Opt: `menu_id: UUID` | `{ total_menus, total_categories, total_items, available_items }` |

### Analytics Tools

| Tool Name | R/W | Approval | Description & AuthZ | Inputs (Required / Optional) | Output Schema |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `get_restaurant_analytics` | Read | No | Aggregated KPIs for the active restaurant (`OWNER`, `MANAGER`, `STAFF` limited). | Opt: `days: int (default 30)` | `{ total_menus, total_categories, total_items, available_items, unavailable_items, pending_approvals }` |
| `get_category_summary` | Read | No | Category-wise item distribution (`OWNER`, `MANAGER`, `STAFF`). | Opt: `menu_id: UUID` | `{ categories: [{ category_name, item_count, available_count }] }` |
| `get_menu_statistics` | Read | No | Price range, dietary breakdown, and availability stats (`OWNER`, `MANAGER`). | Opt: `menu_id: UUID` | `{ min_price_cents, max_price_cents, avg_price_cents, dietary_counts }` |
| `get_recent_menu_activity` | Read | No | Recent menu item updates and extraction jobs (`OWNER`, `MANAGER`). | Opt: `limit: int (<=25)` | `{ recent_items: [...], recent_jobs: [...] }` |

---

## 7. Agent Safety, Prompt Injection & AI Evaluation

### Safety & Prompt Injection
- Uploaded menu text and OCR strings are treated as **untrusted data** enclosed in explicit XML/JSON data boundaries (`<untrusted_menu_data>...</untrusted_menu_data>`).
- The agent has **zero** arbitrary SQL, Python `exec`, or filesystem tools.
- Hidden chain-of-thought is never logged or streamed to the UI; only operational events (`tool_calls_summary`, `workflow_status`, `final_summary`) are recorded.

### Vision & Agent Evaluation Plan (Phase 9)
- **Vision AI Benchmark Dataset**: Curated set of manually verified menu images (clean printed, multi-column, low-light, handwritten/unreadable, multi-page) measuring:
  - Field-level Precision, Recall, and Exact-Match Accuracy for item names, prices, and categories.
  - Missing-field detection rate (`null` + `needs_review: true` when price is absent).
  - Unreadable image rejection rate and 100% Pydantic schema validity.
- **Agent & MCP Benchmark**: Measures request classification accuracy, tool selection & argument correctness, duplicate detection recall, 100% approval enforcement on writes, interrupted-workflow recovery, and 0% cross-tenant data leakage.
