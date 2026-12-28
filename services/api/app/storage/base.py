from abc import ABC, abstractmethod


class StorageProvider(ABC):
    @abstractmethod
    async def save_bytes(self, key: str, data: bytes) -> str:
        """Persist bytes under a server-generated key and return the storage key."""

    @abstractmethod
    async def read_bytes(self, key: str) -> bytes:
        """Read bytes for a stored key."""

    @abstractmethod
    async def delete(self, key: str) -> None:
        """Delete a stored object if it exists."""
