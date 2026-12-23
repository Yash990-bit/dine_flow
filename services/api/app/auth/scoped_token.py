import time
import uuid
import jwt
from pydantic import BaseModel
from app.core.config import Settings
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.models.restaurant import MembershipRole

TOKEN_ISSUER = "dineflow-api"
MCP_TOKEN_AUDIENCE = "dineflow-mcp"
APPROVAL_TOKEN_AUDIENCE = "dineflow-approval"


class ScopedContextClaims(BaseModel):
    iss: str
    aud: str
    sub: str
    restaurant_id: str
    role: str
    scopes: list[str]
    conversation_id: str
    execution_id: str
    request_id: str
    iat: int
    exp: int
    jti: str
    kid: str


class ApprovalGrantClaims(BaseModel):
    iss: str
    aud: str
    sub: str
    restaurant_id: str
    operation: str
    target_entity_id: str | None = None
    target_entity_type: str | None = None
    approval_request_id: str | None = None
    approved_by_user_id: str | None = None
    conversation_id: str | None = None
    execution_id: str | None = None
    canonical_payload_hash: str | None = None
    allowed_operation_scope: str | None = None
    status: str
    iat: int
    exp: int
    jti: str
    kid: str


def default_scopes_for_role(role: MembershipRole) -> list[str]:
    if role == MembershipRole.OWNER:
        return ["restaurant:read", "restaurant:write", "menu:read", "menu:write", "analytics:read"]
    if role == MembershipRole.MANAGER:
        return ["restaurant:read", "menu:read", "menu:write", "analytics:read"]
    return ["restaurant:read", "menu:read", "analytics:read"]


def issue_scoped_context_token(
    settings: Settings,
    *,
    user_id: uuid.UUID,
    restaurant_id: uuid.UUID,
    role: MembershipRole,
    conversation_id: str,
    execution_id: str,
    request_id: str,
    ttl_seconds: int = 300,
) -> str:
    now = int(time.time())
    payload = {
        "iss": TOKEN_ISSUER,
        "aud": MCP_TOKEN_AUDIENCE,
        "sub": str(user_id),
        "restaurant_id": str(restaurant_id),
        "role": role.value,
        "scopes": default_scopes_for_role(role),
        "conversation_id": conversation_id,
        "execution_id": execution_id,
        "request_id": request_id,
        "iat": now,
        "exp": now + ttl_seconds,
        "jti": uuid.uuid4().hex,
        "kid": settings.mcp_auth_key_version,
    }
    return jwt.encode(
        payload,
        settings.mcp_auth_signing_key,
        algorithm="HS256",
        headers={"kid": settings.mcp_auth_key_version},
    )


def verify_scoped_context_token(
    token: str,
    settings: Settings,
    *,
    signing_keys_by_version: dict[str, str] | None = None,
) -> ScopedContextClaims:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise UnauthorizedError("Invalid scoped token header.") from exc

    kid = header.get("kid")
    keys = signing_keys_by_version or {settings.mcp_auth_key_version: settings.mcp_auth_signing_key}
    if not kid or kid not in keys:
        raise UnauthorizedError("Unsupported scoped token key version.")

    try:
        decoded = jwt.decode(
            token,
            keys[kid],
            algorithms=["HS256"],
            audience=MCP_TOKEN_AUDIENCE,
            issuer=TOKEN_ISSUER,
            options={"require": ["iss", "aud", "sub", "restaurant_id", "role", "exp", "iat", "jti", "kid"]},
        )
        return ScopedContextClaims.model_validate(decoded)
    except jwt.ExpiredSignatureError as exc:
        raise UnauthorizedError("Scoped context token expired.") from exc
    except Exception as exc:
        raise UnauthorizedError("Invalid scoped context token.") from exc


def issue_approval_grant_token(
    settings: Settings,
    *,
    user_id: uuid.UUID,
    restaurant_id: uuid.UUID,
    operation: str,
    target_entity_id: str | None = None,
    target_entity_type: str | None = None,
    approval_request_id: uuid.UUID | None = None,
    approved_by_user_id: uuid.UUID | None = None,
    conversation_id: str | None = None,
    execution_id: str | None = None,
    canonical_payload_hash: str | None = None,
    allowed_operation_scope: str | None = None,
    jti: str | None = None,
    ttl_seconds: int = 300,
) -> str:
    now = int(time.time())
    payload = {
        "iss": TOKEN_ISSUER,
        "aud": APPROVAL_TOKEN_AUDIENCE,
        "sub": str(user_id),
        "restaurant_id": str(restaurant_id),
        "operation": operation,
        "target_entity_id": target_entity_id,
        "target_entity_type": target_entity_type,
        "approval_request_id": str(approval_request_id) if approval_request_id else None,
        "approved_by_user_id": str(approved_by_user_id) if approved_by_user_id else None,
        "conversation_id": conversation_id,
        "execution_id": execution_id,
        "canonical_payload_hash": canonical_payload_hash,
        "allowed_operation_scope": allowed_operation_scope,
        "status": "APPROVED",
        "iat": now,
        "exp": now + ttl_seconds,
        "jti": jti or uuid.uuid4().hex,
        "kid": settings.mcp_auth_key_version,
    }
    return jwt.encode(
        payload,
        settings.mcp_auth_signing_key,
        algorithm="HS256",
        headers={"kid": settings.mcp_auth_key_version},
    )


def verify_approval_grant_token(
    token: str | None,
    settings: Settings,
    *,
    expected_user_id: uuid.UUID,
    expected_restaurant_id: uuid.UUID,
    expected_operation: str,
    expected_entity_id: str | None = None,
    expected_payload_hash: str | None = None,
) -> ApprovalGrantClaims:
    if not token:
        raise ForbiddenError(f"Explicit human approval grant required for '{expected_operation}'.")

    try:
        header = jwt.get_unverified_header(token)
        kid = header.get("kid")
        if kid != settings.mcp_auth_key_version:
            raise ForbiddenError("Unsupported approval grant key version.")
        decoded = jwt.decode(
            token,
            settings.mcp_auth_signing_key,
            algorithms=["HS256"],
            audience=APPROVAL_TOKEN_AUDIENCE,
            issuer=TOKEN_ISSUER,
        )
        claims = ApprovalGrantClaims.model_validate(decoded)
    except ForbiddenError:
        raise
    except jwt.ExpiredSignatureError as exc:
        raise ForbiddenError("Approval grant has expired.") from exc
    except Exception as exc:
        raise ForbiddenError("Invalid approval grant.") from exc

    if claims.status != "APPROVED":
        raise ForbiddenError("Approval grant is not approved.")
    if claims.sub != str(expected_user_id) or claims.restaurant_id != str(expected_restaurant_id):
        raise ForbiddenError("Approval grant does not match authenticated user or restaurant.")
    if claims.operation != expected_operation:
        raise ForbiddenError("Approval grant does not match requested operation.")
    if expected_entity_id is not None and claims.target_entity_id != expected_entity_id:
        raise ForbiddenError("Approval grant does not match target entity.")
    if (
        claims.canonical_payload_hash is not None
        and expected_payload_hash is not None
        and claims.canonical_payload_hash != expected_payload_hash
    ):
        raise ForbiddenError("Approval grant payload hash mismatch.")
    return claims
