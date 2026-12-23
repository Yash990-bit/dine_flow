import jwt
from app.auth.context import ScopedAuthContext
from app.config import MCPSettings

TOKEN_ISSUER = "dineflow-api"
TOKEN_AUDIENCE = "dineflow-mcp"


class TokenValidationError(Exception):
    pass


class ScopedTokenValidator:
    def __init__(
        self,
        settings: MCPSettings,
        keys_by_version: dict[str, str] | None = None,
    ) -> None:
        self.settings = settings
        self.keys = keys_by_version or {
            settings.mcp_auth_key_version: settings.mcp_auth_signing_key
        }

    def validate(
        self,
        bearer_token: str,
        *,
        approval_grant_token: str | None = None,
    ) -> ScopedAuthContext:
        try:
            header = jwt.get_unverified_header(bearer_token)
        except jwt.PyJWTError as exc:
            raise TokenValidationError("Malformed token header.") from exc

        kid = header.get("kid")
        if not kid or kid not in self.keys:
            raise TokenValidationError("Unsupported key version.")

        try:
            claims = jwt.decode(
                bearer_token,
                self.keys[kid],
                algorithms=["HS256"],
                audience=TOKEN_AUDIENCE,
                issuer=TOKEN_ISSUER,
                options={
                    "require": [
                        "iss",
                        "aud",
                        "sub",
                        "restaurant_id",
                        "role",
                        "exp",
                        "iat",
                        "jti",
                        "kid",
                    ]
                },
            )
        except jwt.ExpiredSignatureError as exc:
            raise TokenValidationError("Scoped token expired.") from exc
        except jwt.PyJWTError as exc:
            raise TokenValidationError("Invalid scoped token.") from exc

        return ScopedAuthContext(
            user_id=str(claims["sub"]),
            restaurant_id=str(claims["restaurant_id"]),
            role=str(claims["role"]),
            scopes=tuple(claims.get("scopes", [])),
            conversation_id=str(claims.get("conversation_id", "")),
            execution_id=str(claims.get("execution_id", "")),
            request_id=str(claims.get("request_id", "")),
            raw_scoped_token=bearer_token,
            approval_grant_token=approval_grant_token,
        )
