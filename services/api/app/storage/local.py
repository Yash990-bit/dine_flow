from pathlib import Path
from app.core.exceptions import AppException, NotFoundError
from app.storage.base import StorageProvider


class LocalStorageProvider(StorageProvider):
    def __init__(self, root_dir: str) -> None:
        self.root = Path(root_dir).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _safe_path(self, key: str) -> Path:
        if not key or key.startswith("/") or ".." in Path(key).parts:
            raise AppException("INVALID_STORAGE_KEY", "Invalid storage key.", 400)
        resolved = (self.root / key).resolve()
        if not resolved.is_relative_to(self.root):
            raise AppException("INVALID_STORAGE_KEY", "Path traversal rejected.", 400)
        return resolved

    async def save_bytes(self, key: str, data: bytes) -> str:
        target = self._safe_path(key)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
        return key

    async def read_bytes(self, key: str) -> bytes:
        target = self._safe_path(key)
        if not target.is_file():
            raise NotFoundError("Stored file not found.")
        return target.read_bytes()

    async def delete(self, key: str) -> None:
        target = self._safe_path(key)
        if target.is_file():
            target.unlink()
