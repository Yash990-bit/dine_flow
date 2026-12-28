from app.core.config import Settings
from app.storage.base import StorageProvider
from app.storage.local import LocalStorageProvider
from app.storage.s3 import S3StorageProvider


def get_storage_provider(settings: Settings) -> StorageProvider:
    backend = settings.menu_storage_backend.lower()
    if backend == "s3":
        return S3StorageProvider(
            bucket=settings.s3_bucket,
            region=settings.s3_region,
            endpoint_url=settings.s3_endpoint_url or None,
            access_key_id=settings.s3_access_key_id or None,
            secret_access_key=settings.s3_secret_access_key or None,
        )
    return LocalStorageProvider(settings.menu_storage_root)


__all__ = ["LocalStorageProvider", "S3StorageProvider", "StorageProvider", "get_storage_provider"]
