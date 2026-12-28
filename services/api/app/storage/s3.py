"""S3-compatible private object storage provider for production deployments."""

from __future__ import annotations

import asyncio
from functools import partial
from typing import Any

from app.storage.base import StorageProvider


class S3StorageProvider(StorageProvider):
    """Private S3-compatible object storage with server-side encryption."""

    def __init__(
        self,
        *,
        bucket: str,
        region: str = "us-east-1",
        endpoint_url: str | None = None,
        access_key_id: str | None = None,
        secret_access_key: str | None = None,
    ) -> None:
        if not bucket:
            raise ValueError("S3_BUCKET must be configured when MENU_STORAGE_BACKEND=s3.")
        try:
            import boto3  # type: ignore[import-untyped]
            from botocore.config import Config  # type: ignore[import-untyped]
        except ImportError as exc:
            raise RuntimeError(
                "boto3 is required when MENU_STORAGE_BACKEND=s3."
            ) from exc

        self.bucket = bucket
        self._has_custom_endpoint = bool(endpoint_url)
        self._client: Any = boto3.client(
            "s3",
            region_name=region,
            endpoint_url=endpoint_url or None,
            aws_access_key_id=access_key_id or None,
            aws_secret_access_key=secret_access_key or None,
            config=Config(s3={"addressing_style": "path"}) if endpoint_url else None,
        )

    async def save_bytes(self, key: str, data: bytes) -> str:
        clean_key = key.lstrip("/")
        put_kwargs: dict[str, Any] = {
            "Bucket": self.bucket,
            "Key": clean_key,
            "Body": data,
        }
        if not self._has_custom_endpoint:
            put_kwargs["ServerSideEncryption"] = "AES256"
        await asyncio.to_thread(partial(self._client.put_object, **put_kwargs))
        return clean_key

    async def read_bytes(self, key: str) -> bytes:
        clean_key = key.lstrip("/")
        resp = await asyncio.to_thread(
            partial(self._client.get_object, Bucket=self.bucket, Key=clean_key)
        )
        return await asyncio.to_thread(resp["Body"].read)

    async def delete(self, key: str) -> None:
        clean_key = key.lstrip("/")
        await asyncio.to_thread(
            partial(self._client.delete_object, Bucket=self.bucket, Key=clean_key)
        )

    def create_presigned_get_url(self, key: str, expires_seconds: int = 300) -> str:
        return str(
            self._client.generate_presigned_url(
                "get_object",
                Params={"Bucket": self.bucket, "Key": key.lstrip("/")},
                ExpiresIn=expires_seconds,
            )
        )
