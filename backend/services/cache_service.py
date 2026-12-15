import os
import json
from urllib.parse import urlparse
from typing import Any, Optional, Dict

_stats = {"hits": 0, "misses": 0}
_client = None
_client_url = ""


def _clean_env(name: str, default: str = "") -> str:
    val = os.getenv(name, default)
    return val.strip().strip('"').strip("'") if val else default


def get_redis_url() -> str:
    return _clean_env("REDIS_URL", "")


def _get_client():
    global _client, _client_url
    url = get_redis_url()
    if not url:
        return None
    if _client is not None and _client_url == url:
        return _client
    try:
        import redis
        _client = redis.from_url(
            url,
            socket_connect_timeout=1.5,
            socket_timeout=1.5,
            decode_responses=True,
            max_connections=20,
        )
        _client_url = url
        return _client
    except Exception:
        return None


def cache_get(key: str) -> Optional[Any]:
    """Lee un valor JSON desde Amazon ElastiCache (Redis). Fallback silencioso si no hay Redis."""
    client = _get_client()
    if not client:
        return None
    try:
        raw = client.get(f"ecoraee:{key}")
        if raw is not None:
            _stats["hits"] += 1
            return json.loads(raw)
        _stats["misses"] += 1
        return None
    except Exception:
        return None


def cache_set(key: str, value: Any, ttl_seconds: int = 30) -> bool:
    """Guarda un valor JSON en Amazon ElastiCache (Redis) con TTL."""
    client = _get_client()
    if not client:
        return False
    try:
        client.setex(f"ecoraee:{key}", ttl_seconds, json.dumps(value, default=str))
        return True
    except Exception:
        return False


def cache_invalidate(*keys: str) -> None:
    """Invalida llaves en ElastiCache tras operaciones de escritura (INSERT/UPDATE/DELETE)."""
    client = _get_client()
    if not client:
        return
    try:
        full_keys = [f"ecoraee:{k}" for k in keys]
        if full_keys:
            client.delete(*full_keys)
    except Exception:
        pass


def check_cache_status() -> Dict[str, Any]:
    """Diagnóstico en vivo de Amazon ElastiCache (Redis) para el Monitor AWS."""
    url = get_redis_url()
    if not url:
        return {
            "configured": False,
            "connected": False,
            "host": "No configurado (directo a RDS)",
            "hits": _stats["hits"],
            "misses": _stats["misses"],
            "keys_count": 0,
            "error": "REDIS_URL no configurado (opcional: definir endpoint de ElastiCache o redis://redis-cache:6379/0)",
        }

    parsed = urlparse(url)
    host_display = f"{parsed.hostname}:{parsed.port or 6379}"
    try:
        client = _get_client()
        if not client:
            raise RuntimeError("Librería redis no disponible")
        client.ping()
        keys_count = len(client.keys("ecoraee:*"))
        return {
            "configured": True,
            "connected": True,
            "host": host_display,
            "hits": _stats["hits"],
            "misses": _stats["misses"],
            "keys_count": keys_count,
            "error": None,
        }
    except Exception as e:
        return {
            "configured": True,
            "connected": False,
            "host": host_display,
            "hits": _stats["hits"],
            "misses": _stats["misses"],
            "keys_count": 0,
            "error": str(e),
        }
