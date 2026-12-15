import os
import re
from contextvars import ContextVar
from typing import Any, Dict, Optional

_request_audit_ctx: ContextVar[Dict[str, Any]] = ContextVar("request_audit_ctx", default={})

_DEFAULT_ALLOWED_CITIES = {"quito", "cumbayá", "cumbaya", "campus uide", "planta norte", "planta sur", "centro valle"}
_PRIVATE_IP_PREFIXES = ("127.", "::1", "10.", "172.", "192.168.", "localhost", "testclient")

_PRESERVE_CASE_KEYS = {
    "contrasena",
    "password",
    "uuid",
    "url",
    "archivourl",
    "evidenciaurl",
    "rutaurl_s3",
    "imagenurl",
    "mapaurl",
    "token",
    "fecha",
    "fecharegistro",
    "fechaprogramada",
    "fechahora",
    "estado",
    "estadoinicial",
    "nuevoestado",
    "tipo",
    "tiponodo",
    "numeroserie",
    "codigolote",
    "tabla",
    "tablaafectada",
    "accion",
    "accionrealizada",
}

_MAX_LEN_BY_KEY = {
    "numeroserie": 60,
    "placa": 15,
    "direccion": 180,
    "direccionrecojo": 180,
    "descripcion": 500,
    "observaciones": 500,
    "diagnostico": 500,
    "detalle": 500,
    "correo": 120,
}

_DECIMAL_COMMA_RE = re.compile(r"^-?\d+,\d+$")


def get_allowed_cities() -> set:
    raw = os.getenv("ALLOWED_CITIES", "").strip()
    if not raw:
        return _DEFAULT_ALLOWED_CITIES
    return {c.strip().lower() for c in raw.split(",") if c.strip()}


def _is_ip_authorized(ip: str) -> bool:
    if not ip:
        return True
    ip_l = ip.strip().lower()
    if any(ip_l.startswith(p) for p in _PRIVATE_IP_PREFIXES):
        return True
    extra_prefixes = os.getenv("ALLOWED_IP_PREFIXES", "").strip()
    if extra_prefixes:
        for pref in extra_prefixes.split(","):
            p = pref.strip().lower()
            if p and ip_l.startswith(p):
                return True
    return False


def build_request_context(
    client_ip: str,
    user_id_raw: Optional[str] = None,
    user_name_raw: Optional[str] = None,
    city_raw: Optional[str] = None,
) -> Dict[str, Any]:
    raw_ip = (client_ip or "desconocida").split(",")[0].strip()
    # Limpiar formato IPv4:puerto (ej. CloudFront-Viewer-Address "186.1.2.3:54321")
    if raw_ip.count(":") == 1 and "." in raw_ip:
        raw_ip = raw_ip.split(":", 1)[0].strip()
    ip = raw_ip or "desconocida"
    try:
        user_id = int(user_id_raw) if user_id_raw and str(user_id_raw).isdigit() else 1
    except Exception:
        user_id = 1
    user_name = (user_name_raw or "admin uide").strip().lower()[:80]
    city = (city_raw or "quito").strip().lower()[:60]

    allowed_cities = get_allowed_cities()
    city_ok = city in allowed_cities
    ip_ok = _is_ip_authorized(ip)

    reasons = []
    if not city_ok:
        reasons.append(f"ciudad '{city}' fuera de zona designada")
    if not ip_ok:
        reasons.append(f"ip externa '{ip}' fuera de red autorizada")

    out_of_zone = len(reasons) > 0
    warning = (
        f"ADVERTENCIA FUERA DE ZONA: {', '.join(reasons)}"
        if out_of_zone
        else None
    )

    return {
        "ip": ip,
        "user_id": user_id,
        "user_name": user_name,
        "city": city,
        "out_of_zone": out_of_zone,
        "warning": warning,
    }


def set_request_context(ctx: Dict[str, Any]):
    return _request_audit_ctx.set(ctx)


def reset_request_context(token) -> None:
    _request_audit_ctx.reset(token)


def get_request_context() -> Dict[str, Any]:
    return _request_audit_ctx.get() or {}


def format_audit_detail(base_detail: str) -> str:
    ctx = get_request_context()
    detail = (base_detail or "").strip()
    if not ctx:
        return detail

    meta = f"[ip: {ctx.get('ip', 'n/a')} | operador: {ctx.get('user_name', 'sistema')} | zona: {ctx.get('city', 'n/a')}]"
    if ctx.get("out_of_zone") and ctx.get("warning"):
        return f"{detail} {meta} [{ctx['warning']}]".strip()
    return f"{detail} {meta}".strip()


def normalize_json_payload(value: Any, parent_key: str = "") -> Any:
    """Normaliza recursivamente payloads JSON: minúsculas, decimales con punto y límites máximos."""
    if value is None:
        return None
    if isinstance(value, list):
        return [normalize_json_payload(item, parent_key) for item in value]
    if isinstance(value, dict):
        return {k: normalize_json_payload(v, k) for k, v in value.items()}
    if isinstance(value, str):
        key_l = (parent_key or "").lower()
        trimmed = value.strip()

        if _DECIMAL_COMMA_RE.match(trimmed):
            return trimmed.replace(",", ".")

        if key_l in _PRESERVE_CASE_KEYS or "url" in key_l or "fecha" in key_l:
            return trimmed[:300]

        max_len = _MAX_LEN_BY_KEY.get(key_l)
        if not max_len:
            if any(tok in key_l for tok in ("desc", "obs", "diag", "detall")):
                max_len = 500
            elif "dir" in key_l:
                max_len = 180
            else:
                max_len = 120
        return trimmed.lower()[:max_len]
    return value
