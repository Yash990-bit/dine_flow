from functools import lru_cache
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class MCPSettings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../../.env"),
        env_file_encoding="utf-8",
        enable_decoding=False,
        extra="ignore",
    )

    app_name: str = "dineflow-mcp-server"
    log_level: str = "INFO"

    mcp_service_api_url: str = "http://localhost:8000/api/v1"
    mcp_request_timeout_seconds: int = 30
    mcp_max_concurrent_requests: int = 20
    mcp_max_body_bytes: int = 1_048_576  # 1 MB

    mcp_auth_signing_key: str = "dev-mcp-signing-key-change-in-production"
    mcp_auth_key_version: str = "v1"
    mcp_allowed_origins: list[str] = [
        "http://localhost:8000",
        "http://localhost:3000",
        "http://api:8000",
    ]

    @field_validator("mcp_allowed_origins", mode="before")
    @classmethod
    def parse_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            return [v.strip() for v in value.split(",") if v.strip()]
        return value


@lru_cache
def get_mcp_settings() -> MCPSettings:
    return MCPSettings()
