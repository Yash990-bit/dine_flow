from functools import lru_cache
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        enable_decoding=False,
        extra="ignore",
    )

    app_name: str = "DineFlow AI API"
    app_env: str = "development"
    log_level: str = "INFO"

    database_url: str = "postgresql+asyncpg://dineflow:dineflow_dev_password@localhost:5432/dineflow"
    redis_url: str = "redis://localhost:6379/0"

    session_secret: str = "dev-only-change-in-production"
    session_cookie_name: str = "dineflow_session"
    session_ttl_seconds: int = 604800  # 7 days
    cookie_secure: bool = False

    cors_origins: list[str] = ["http://localhost:3000"]

    # Centralized Groq Configuration (Fixed Initial Model — Phase 4+)
    groq_api_key: str = ""
    groq_chat_model: str = "qwen/qwen3.8-27b"
    groq_vision_model: str = "qwen/qwen3.8-27b"
    groq_timeout_seconds: int = 60
    groq_max_retries: int = 3

    # Menu Extraction & Private Storage
    menu_max_file_size_mb: int = 10
    menu_max_pdf_pages: int = 15
    menu_image_batch_size: int = 3
    menu_storage_backend: str = "local"
    menu_storage_root: str = "./storage/uploads"
    menu_extraction_worker_concurrency: int = 2

    # MCP Server & Client Configuration (Phase 6)
    mcp_server_url: str = "http://localhost:8001/mcp"
    mcp_request_timeout_seconds: int = 30
    mcp_allowed_origins: list[str] = ["http://localhost:8000", "http://localhost:3000", "http://api:8000"]
    mcp_auth_signing_key: str = "dev-mcp-signing-key-change-in-production"
    mcp_auth_key_version: str = "v1"
    mcp_service_api_url: str = "http://localhost:8000/api/v1"
    mcp_max_concurrent_requests: int = 20

    # LangGraph Persistence & Human Approval (Phase 7)
    langgraph_checkpointer_backend: str = "memory"
    approval_expiry_minutes: int = 30

    # Analytics & Redis Caching (Phase 8)
    analytics_cache_enabled: bool = True
    analytics_cache_ttl_overview_seconds: int = 30
    analytics_cache_ttl_menu_seconds: int = 30
    analytics_cache_ttl_category_seconds: int = 60
    analytics_cache_ttl_extraction_seconds: int = 15
    analytics_cache_ttl_approval_seconds: int = 10
    analytics_cache_lock_timeout_seconds: int = 5

    # Production Database Pooling, Object Storage & Observability (Phase 10)
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_pool_timeout: int = 30
    db_pool_recycle: int = 1800
    s3_bucket: str = ""
    s3_region: str = "us-east-1"
    s3_endpoint_url: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    error_reporting_dsn: str = ""
    metrics_enabled: bool = True

    @field_validator("mcp_allowed_origins", mode="before")
    @classmethod
    def parse_mcp_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [o.strip() for o in value.split(",") if o.strip()]
        return value

    @field_validator("cors_origins", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
