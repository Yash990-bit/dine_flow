# DineFlow AI — Database Design (PostgreSQL + SQLAlchemy 2.x + Alembic)

## 1. Design Principles & Tenant Isolation

DineFlow AI uses **PostgreSQL 16** managed exclusively through **SQLAlchemy 2.x** and **Alembic** migrations in `services/api`.

1. **UUID Primary Keys (`UUID`)**: Prevents cross-tenant ID enumeration.
2. **Strict Multi-Tenant Isolation**: Every restaurant-owned table carries `restaurant_id` (UUID FK -> `restaurants.id`). All repository queries require an explicit `restaurant_id` parameter validated against the user's `RestaurantMembership`—never relying solely on child primary keys.
3. **Integer Minor-Unit Pricing**: Monetary values (`price_cents`) use `INTEGER` alongside `CHAR(3)` ISO 4217 currency codes.
4. **Additional Persistence**:
   - **Redis**: Primary store for active user sessions (fast lookup/revocation) and analytics caching.
   - **LangGraph Checkpointer Tables**: `checkpoints`, `checkpoint_blobs`, `checkpoint_writes` managed by `langgraph-checkpoint-postgres` in a dedicated `langgraph` schema (or prefixed tables) so interrupted human-approval workflows persist across restarts.
5. **Deletion Strategy**:
   - `restaurants` -> `ON DELETE CASCADE` to operational tables (`menus`, `menu_categories`, `menu_items`, `menu_variants`, `menu_images`, `menu_extraction_jobs`, `agent_conversations`, `approval_requests`).
   - `users` -> `ON DELETE RESTRICT` on audit/history foreign keys (`audit_logs.actor_user_id`, `approval_requests.requested_by_user_id`) or soft-deactivation (`is_active = false`) to preserve compliance trails.

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ RestaurantMembership : "has"
    Restaurant ||--o{ RestaurantMembership : "includes"
    Restaurant ||--o{ Menu : "owns"
    Menu ||--o{ MenuCategory : "contains"
    MenuCategory ||--o{ MenuItem : "groups"
    MenuItem ||--o{ MenuVariant : "has"
    Restaurant ||--o{ MenuExtractionJob : "runs"
    User ||--o{ MenuExtractionJob : "initiates"
    MenuExtractionJob ||--o{ MenuImage : "uses"
    MenuExtractionJob ||--o| MenuExtractionResult : "produces"
    Restaurant ||--o{ AgentConversation : "scopes"
    User ||--o{ AgentConversation : "starts"
    AgentConversation ||--o{ AgentExecution : "logs"
    Restaurant ||--o{ ApprovalRequest : "governs"
    AgentExecution ||--o| ApprovalRequest : "pauses_for"
    Restaurant ||--o{ AuditLog : "records"

    User {
        uuid id PK
        varchar email UK
        varchar full_name
        text password_hash
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    Restaurant {
        uuid id PK
        varchar name
        varchar slug UK
        varchar cuisine_type
        varchar phone
        varchar email
        varchar address_line1
        varchar city
        varchar state
        varchar postal_code
        varchar country
        char currency
        varchar timezone
        varchar logo_key
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    RestaurantMembership {
        uuid id PK
        uuid user_id FK
        uuid restaurant_id FK
        enum role
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    Menu {
        uuid id PK
        uuid restaurant_id FK
        varchar name
        text description
        boolean is_active
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }

    MenuCategory {
        uuid id PK
        uuid restaurant_id FK
        uuid menu_id FK
        varchar name
        text description
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }

    MenuItem {
        uuid id PK
        uuid restaurant_id FK
        uuid menu_id FK
        uuid category_id FK
        varchar name
        text description
        int price_cents
        char currency
        enum dietary_label
        boolean is_available
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }

    MenuVariant {
        uuid id PK
        uuid restaurant_id FK
        uuid menu_item_id FK
        varchar name
        int price_cents
        boolean is_available
        int sort_order
        timestamptz created_at
        timestamptz updated_at
    }

    MenuExtractionJob {
        uuid id PK
        uuid restaurant_id FK
        uuid created_by_user_id FK
        enum status
        varchar target_menu_name
        varchar error_code
        text error_message
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }

    MenuImage {
        uuid id PK
        uuid restaurant_id FK
        uuid extraction_job_id FK
        varchar storage_key UK
        varchar original_filename
        varchar mime_type
        int size_bytes
        int page_order
        timestamptz created_at
        timestamptz updated_at
    }

    MenuExtractionResult {
        uuid id PK
        uuid restaurant_id FK
        uuid extraction_job_id FK
        varchar model_id
        jsonb raw_payload
        jsonb validated_draft
        jsonb warnings
        int item_count
        int needs_review_count
        timestamptz created_at
        timestamptz updated_at
    }

    AgentConversation {
        uuid id PK
        uuid restaurant_id FK
        uuid user_id FK
        varchar title
        varchar thread_id UK
        timestamptz created_at
        timestamptz updated_at
    }

    AgentExecution {
        uuid id PK
        uuid restaurant_id FK
        uuid conversation_id FK
        uuid user_id FK
        varchar intent
        enum status
        jsonb tool_calls_summary
        text final_summary
        varchar error_code
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }

    ApprovalRequest {
        uuid id PK
        uuid restaurant_id FK
        uuid execution_id FK
        uuid requested_by_user_id FK
        uuid reviewed_by_user_id FK
        enum status
        varchar action_type
        jsonb proposed_changes
        text review_notes
        timestamptz reviewed_at
        timestamptz created_at
        timestamptz updated_at
    }

    AuditLog {
        uuid id PK
        uuid restaurant_id FK
        uuid actor_user_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb metadata
        timestamptz created_at
    }
```

---

## 3. PostgreSQL Enums

| Enum Name | Values |
| :--- | :--- |
| `membership_role` | `OWNER`, `MANAGER`, `STAFF` |
| `dietary_label` | `vegetarian`, `non_vegetarian`, `vegan`, `gluten_free`, `unknown` |
| `extraction_job_status` | `PENDING`, `PROCESSING`, `REVIEW_REQUIRED`, `APPROVED`, `FAILED` |
| `agent_execution_status` | `RUNNING`, `AWAITING_APPROVAL`, `COMPLETED`, `REJECTED`, `FAILED` |
| `approval_status` | `PENDING`, `APPROVED`, `REJECTED`, `EXPIRED` |

---

## 4. Detailed Table Specifications

### 1. `users` (`User`)
- **Ownership**: Platform identity.
- **Columns**: `id` (`UUID`, PK), `email` (`VARCHAR(255)`, NOT NULL, UNIQUE), `full_name` (`VARCHAR(120)`, NOT NULL), `password_hash` (`TEXT`, NOT NULL), `is_active` (`BOOLEAN`, NOT NULL, default `true`), `created_at` (`TIMESTAMPTZ`, NOT NULL), `updated_at` (`TIMESTAMPTZ`, NOT NULL).
- **Indexes**: Unique `(email)`.

### 2. `restaurants` (`Restaurant`)
- **Ownership**: Tenant root entity.
- **Columns**: `id` (`UUID`, PK), `name` (`VARCHAR(150)`, NOT NULL), `slug` (`VARCHAR(160)`, NOT NULL, UNIQUE), `cuisine_type` (`VARCHAR(80)`, NULL), `phone` (`VARCHAR(40)`, NULL), `email` (`VARCHAR(255)`, NULL), `address_line1` (`VARCHAR(255)`, NULL), `city` (`VARCHAR(100)`, NULL), `state` (`VARCHAR(100)`, NULL), `postal_code` (`VARCHAR(30)`, NULL), `country` (`VARCHAR(80)`, NULL), `currency` (`CHAR(3)`, NOT NULL, default `'USD'`), `timezone` (`VARCHAR(64)`, NOT NULL, default `'UTC'`), `logo_key` (`VARCHAR(255)`, NULL), `is_active` (`BOOLEAN`, NOT NULL, default `true`), `created_at`, `updated_at` (`TIMESTAMPTZ`, NOT NULL).
- **Indexes**: `(is_active)`, unique `(slug)`.

### 3. `restaurant_memberships` (`RestaurantMembership`)
- **Ownership**: Links `users` and `restaurants`.
- **Columns**: `id` (`UUID`, PK), `user_id` (`UUID`, FK -> `users.id` CASCADE), `restaurant_id` (`UUID`, FK -> `restaurants.id` CASCADE), `role` (`membership_role`, NOT NULL), `is_active` (`BOOLEAN`, NOT NULL, default `true`), `created_at`, `updated_at`.
- **Constraints**: `UNIQUE (user_id, restaurant_id)`.
- **Indexes**: `(restaurant_id, role)`, `(user_id, is_active)`.

### 4. `menus` (`Menu`)
- **Ownership**: `restaurant_id` (FK -> `restaurants.id` CASCADE).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `name` (`VARCHAR(120)`, NOT NULL), `description` (`TEXT`, NULL), `is_active` (`BOOLEAN`, NOT NULL, default `true`), `sort_order` (`INTEGER`, NOT NULL, default `0`), `created_at`, `updated_at`.
- **Constraints**: `UNIQUE (restaurant_id, name)`.
- **Indexes**: `(restaurant_id, is_active, sort_order)`.

### 5. `menu_categories` (`MenuCategory`)
- **Ownership**: `restaurant_id` + `menu_id` (FK -> `menus.id` CASCADE).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `menu_id` (`UUID`, NOT NULL), `name` (`VARCHAR(120)`, NOT NULL), `description` (`TEXT`, NULL), `sort_order` (`INTEGER`, NOT NULL, default `0`), `created_at`, `updated_at`.
- **Constraints**: `UNIQUE (menu_id, name)`.
- **Indexes**: `(restaurant_id)`, `(menu_id, sort_order)`.

### 6. `menu_items` (`MenuItem`)
- **Ownership**: `restaurant_id` + `menu_id` + `category_id` (FK -> `menu_categories.id` CASCADE).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `menu_id` (`UUID`, NOT NULL), `category_id` (`UUID`, NOT NULL), `name` (`VARCHAR(160)`, NOT NULL), `description` (`TEXT`, NULL), `price_cents` (`INTEGER`, NOT NULL), `currency` (`CHAR(3)`, NOT NULL, default `'USD'`), `dietary_label` (`dietary_label`, NOT NULL, default `'unknown'`), `is_available` (`BOOLEAN`, NOT NULL, default `true`), `sort_order` (`INTEGER`, NOT NULL, default `0`), `created_at`, `updated_at`.
- **Constraints**: `UNIQUE (category_id, name)`, `CHECK (price_cents >= 0)`.
- **Indexes**: `(restaurant_id, is_available)`, `(restaurant_id, updated_at DESC)`, `(menu_id, category_id, sort_order)`, `(category_id)`.

### 7. `menu_variants` (`MenuVariant`)
- **Ownership**: `restaurant_id` + `menu_item_id` (FK -> `menu_items.id` CASCADE).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `menu_item_id` (`UUID`, NOT NULL), `name` (`VARCHAR(100)`, NOT NULL), `price_cents` (`INTEGER`, NOT NULL), `is_available` (`BOOLEAN`, NOT NULL, default `true`), `sort_order` (`INTEGER`, NOT NULL, default `0`), `created_at`, `updated_at`.
- **Constraints**: `UNIQUE (menu_item_id, name)`, `CHECK (price_cents >= 0)`.
- **Indexes**: `(menu_item_id, sort_order)`, `(restaurant_id)`.

### 8. `menu_extraction_jobs` (`MenuExtractionJob`)
- **Ownership**: `restaurant_id` + `created_by_user_id` (FK -> `users.id` RESTRICT).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `created_by_user_id` (`UUID`, NOT NULL), `status` (`extraction_job_status`, NOT NULL, default `'PENDING'`), `target_menu_name` (`VARCHAR(120)`, NULL), `error_code` (`VARCHAR(64)`, NULL), `error_message` (`TEXT`, NULL), `completed_at` (`TIMESTAMPTZ`, NULL), `created_at`, `updated_at`.
- **Indexes**: `(restaurant_id, status, created_at DESC)`, `(created_by_user_id)`.

### 9. `menu_images` (`MenuImage`)
- **Ownership**: `restaurant_id` + `extraction_job_id` (FK -> `menu_extraction_jobs.id` CASCADE).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `extraction_job_id` (`UUID`, NOT NULL), `storage_key` (`VARCHAR(255)`, NOT NULL, UNIQUE), `original_filename` (`VARCHAR(255)`, NOT NULL), `mime_type` (`VARCHAR(64)`, NOT NULL), `size_bytes` (`INTEGER`, NOT NULL), `page_order` (`INTEGER`, NOT NULL, default `0`), `created_at`, `updated_at`.
- **Indexes**: `(extraction_job_id, page_order)`, `(restaurant_id)`.

### 10. `menu_extraction_results` (`MenuExtractionResult`)
- **Ownership**: `restaurant_id` + `extraction_job_id` (FK -> `menu_extraction_jobs.id` CASCADE, UNIQUE).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `extraction_job_id` (`UUID`, NOT NULL, UNIQUE), `model_id` (`VARCHAR(100)`, NOT NULL), `raw_payload` (`JSONB`, NULL), `validated_draft` (`JSONB`, NOT NULL), `warnings` (`JSONB`, NOT NULL, default `'[]'`), `item_count` (`INTEGER`, NOT NULL, default `0`), `needs_review_count` (`INTEGER`, NOT NULL, default `0`), `created_at`, `updated_at`.
- **Indexes**: `(restaurant_id, created_at DESC)`.

### 11. `agent_conversations` (`AgentConversation`)
- **Ownership**: `restaurant_id` + `user_id` (FK -> `users.id` RESTRICT).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `user_id` (`UUID`, NOT NULL), `title` (`VARCHAR(160)`, NOT NULL), `thread_id` (`VARCHAR(120)`, NOT NULL, UNIQUE — LangGraph `thread_id`), `created_at`, `updated_at`.
- **Indexes**: `(restaurant_id, user_id, updated_at DESC)`.

### 12. `agent_executions` (`AgentExecution`)
- **Ownership**: `restaurant_id` + `conversation_id` (FK -> `agent_conversations.id` CASCADE) + `user_id`.
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `conversation_id` (`UUID`, NOT NULL), `user_id` (`UUID`, NOT NULL), `intent` (`VARCHAR(80)`, NULL), `status` (`agent_execution_status`, NOT NULL), `tool_calls_summary` (`JSONB`, NOT NULL, default `'[]'`), `final_summary` (`TEXT`, NULL), `error_code` (`VARCHAR(64)`, NULL), `completed_at` (`TIMESTAMPTZ`, NULL), `created_at`, `updated_at`.
- **Indexes**: `(restaurant_id, status, created_at DESC)`, `(conversation_id, created_at)`.

### 13. `approval_requests` (`ApprovalRequest`)
- **Ownership**: `restaurant_id` + `execution_id` (FK -> `agent_executions.id` CASCADE, UNIQUE) + `requested_by_user_id` + `reviewed_by_user_id` (NULL).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NOT NULL), `execution_id` (`UUID`, NOT NULL, UNIQUE), `requested_by_user_id` (`UUID`, NOT NULL), `reviewed_by_user_id` (`UUID`, NULL), `status` (`approval_status`, NOT NULL, default `'PENDING'`), `action_type` (`VARCHAR(80)`, NOT NULL), `proposed_changes` (`JSONB`, NOT NULL), `review_notes` (`TEXT`, NULL), `reviewed_at` (`TIMESTAMPTZ`, NULL), `created_at`, `updated_at`.
- **Indexes**: `(restaurant_id, status, created_at DESC)`.

### 14. `audit_logs` (`AuditLog`)
- **Ownership**: `restaurant_id` (NULL only for platform-level auth events) + `actor_user_id` (FK -> `users.id` RESTRICT).
- **Columns**: `id` (`UUID`, PK), `restaurant_id` (`UUID`, NULL), `actor_user_id` (`UUID`, NOT NULL), `action` (`VARCHAR(100)`, NOT NULL), `entity_type` (`VARCHAR(80)`, NOT NULL), `entity_id` (`UUID`, NULL), `metadata` (`JSONB`, NOT NULL, default `'{}'`), `created_at` (`TIMESTAMPTZ`, NOT NULL).
- **Indexes**: `(restaurant_id, created_at DESC)`, `(actor_user_id, created_at DESC)`.

---

## 5. Preventing Cross-Restaurant Data Access

1. **Repository-Level Tenant Scoping**: Every SQLAlchemy repository method accepts `restaurant_id: UUID` and includes `.where(Model.restaurant_id == restaurant_id)` on all `SELECT`, `UPDATE`, and `DELETE` statements.
2. **Membership Guard**: FastAPI dependencies and MCP auth middleware verify `RestaurantMembership(user_id, restaurant_id, is_active=True)` before any repository method is invoked.
3. **Cross-Entity Consistency**: When inserting a `MenuItem` into a `category_id` and `menu_id`, the service verifies both belong to the same `restaurant_id`.
