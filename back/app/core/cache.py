import time
from typing import Any


class TTLCache:
    """Tiny in-memory cache whose entries expire after `ttl` seconds."""

    def __init__(self, ttl: float, max_size: int = 512) -> None:
        self.ttl = ttl
        self.max_size = max_size
        self._items: dict[Any, tuple[float, Any]] = {}

    def get(self, key: Any) -> Any | None:
        entry = self._items.get(key)
        if entry is None:
            return None
        stored_at, value = entry
        if time.monotonic() - stored_at > self.ttl:
            del self._items[key]
            return None
        return value

    def set(self, key: Any, value: Any) -> None:
        if len(self._items) >= self.max_size:
            self._items.pop(next(iter(self._items)))
        self._items[key] = (time.monotonic(), value)
