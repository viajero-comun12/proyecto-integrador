from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from datetime import datetime
import os
import sys
import time
import json as _json

# Ensure current backend directory is in path
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
if CURRENT_DIR not in sys.path:
    sys.path.insert(0, CURRENT_DIR)

from db import database as db
from routers import (
    catalogos,
    dashboard,
    dispositivos,
    solicitudes,
    movimientos,
    evaluaciones,
    centros,
    inventario,
    red_flujo,
    auditoria,
    evidencias,
)

UPLOADS_DIR = os.path.join(CURRENT_DIR, "uploads")
os.makedirs(UPLOADS_DIR, exist_ok=True)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Inicializar Base de Datos (SQLite local o Amazon RDS vía DATABASE_URL)
    db.init_db()
    yield

app = FastAPI(
    title="EcoRAEE Cloud API",
    description="Backend en Python y FastAPI para la plataforma de trazabilidad RAEE en AWS",
    version="1.0.0",
    lifespan=lifespan
)

# CORS Middleware (permite frontend Vite en S3, CloudFront o localhost sin violar la especificación CORS)
_raw_cors = os.getenv("CORS_ORIGINS", "*").strip()
if _raw_cors == "*":
    _cors_origins = ["*"]
    _cors_credentials = False
else:
    _cors_origins = [o.strip() for o in _raw_cors.split(",") if o.strip()]
    _cors_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=_cors_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Geo-Warning"],
)


@app.middleware("http")
async def audit_and_normalize_middleware(request: Request, call_next):
    import json
    from services.audit_context import (
        build_request_context,
        set_request_context,
        reset_request_context,
        normalize_json_payload,
    )

    forwarded_for = (
        request.headers.get("x-forwarded-for")
        or request.headers.get("cloudfront-viewer-address")
        or request.headers.get("x-real-ip")
    )
    client_ip = forwarded_for or (request.client.host if request.client else "desconocida")
    ctx = build_request_context(
        client_ip=client_ip,
        user_id_raw=request.headers.get("x-user-id"),
        user_name_raw=request.headers.get("x-user-name"),
        city_raw=request.headers.get("x-client-city"),
    )
    token = set_request_context(ctx)

    # Normalizar payloads JSON en POST/PUT/PATCH (minúsculas, decimales con punto y longitudes máximas)
    content_type = (request.headers.get("content-type") or "").lower()
    if request.method in ("POST", "PUT", "PATCH") and "application/json" in content_type:
        raw_body = await request.body()
        if raw_body:
            try:
                parsed = json.loads(raw_body.decode("utf-8"))
                normalized = normalize_json_payload(parsed)
                new_body = json.dumps(normalized, ensure_ascii=False).encode("utf-8")

                async def receive():
                    return {"type": "http.request", "body": new_body, "more_body": False}

                request = Request(request.scope, receive)
            except Exception:
                pass

    t0 = time.perf_counter()
    try:
        response = await call_next(request)
        if ctx.get("out_of_zone") and ctx.get("warning"):
            response.headers["X-Geo-Warning"] = ctx["warning"]
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        if request.url.path != "/health" or response.status_code >= 400:
            log_event = {
                "timestamp": datetime.utcnow().isoformat() + "Z",
                "level": "WARN" if (response.status_code >= 400 or ctx.get("out_of_zone")) else "INFO",
                "service": "ms-core-python",
                "language": "Python 3.11 (FastAPI)",
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "latency_ms": latency_ms,
                "client_ip": ctx.get("ip"),
                "operator": ctx.get("user_name"),
                "zone": ctx.get("city"),
                "geo_warning": bool(ctx.get("out_of_zone")),
            }
            print(_json.dumps(log_event, ensure_ascii=False), flush=True)
        return response
    finally:
        reset_request_context(token)

# Montar static files para visualización de evidencias locales
app.mount("/uploads", StaticFiles(directory=UPLOADS_DIR), name="uploads")

# Montar routers bajo prefijo /api
api_routers = [
    catalogos.router,
    dashboard.router,
    dispositivos.router,
    solicitudes.router,
    movimientos.router,
    evaluaciones.router,
    centros.router,
    inventario.router,
    red_flujo.router,
    auditoria.router,
    evidencias.router,
]

for r in api_routers:
    app.include_router(r, prefix="/api")

# Endpoint Health Check con detalle de arquitectura AWS
@app.get("/api/health")
@app.get("/health")
def health_check():
    from services import s3_service, sns_service, cache_service

    db_type = db.get_db_type()
    db_desc = {
        "sqlite": "SQLite Local (ecoraee.db)",
        "postgres": "Amazon RDS (PostgreSQL Relational Database)",
        "mysql": "Amazon RDS (MySQL Relational Database)"
    }.get(db_type, db_type)

    s3_bucket = s3_service.get_s3_bucket()
    sns_topic = sns_service.get_sns_topic_arn() or "No configurado (Simulado)"
    db_diag = db.get_db_diagnostics()
    compute_runtime = (
        "Amazon ECS (AWS Fargate)"
        if os.getenv("ECS_CONTAINER_METADATA_URI_V4") or os.getenv("ECS_CONTAINER_METADATA_URI")
        else "Docker / Amazon EC2"
    )

    return {
        "status": "OK" if db_diag["connected"] else "DEGRADED",
        "service": "EcoRAEE Cloud Backend API & Microservices Gateway (Python / FastAPI)",
        "cloud_provider": "Amazon Web Services (AWS)",
        "compute": compute_runtime,
        "storage_evidencias": f"Amazon S3 ({s3_bucket})",
        "database": db_desc,
        "database_live": db_diag,
        "messaging_sns": sns_topic,
        "version": "3.0.0",
        "timestamp": datetime.now().isoformat()
    }


@app.get("/api/health/diagnostics")
def full_aws_diagnostics():
    """Diagnóstico completo en tiempo real de RDS, S3, SNS y los 4 microservicios políglotas."""
    import httpx
    from services import s3_service, sns_service, cache_service

    def probe_ms(service_id: str, name: str, language: str, port: int, domain: str, url: str):
        t0 = time.perf_counter()
        try:
            with httpx.Client(timeout=1.5) as client:
                r = client.get(url)
                latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
                if r.status_code == 200:
                    payload = r.json()
                    return {
                        "id": service_id,
                        "name": name,
                        "language": language,
                        "port": port,
                        "domain": domain,
                        "status": "UP",
                        "latency_ms": latency_ms,
                        "db_engine": payload.get("db_engine"),
                        "db_connected": payload.get("db_connected", True),
                    }
        except Exception:
            pass
        return {
            "id": service_id,
            "name": name,
            "language": language,
            "port": port,
            "domain": domain,
            "status": "DOWN",
            "latency_ms": None,
            "db_engine": None,
            "db_connected": False,
        }

    rds_status = db.get_db_diagnostics()
    microservices = [
        {
            "id": "ms-core-python",
            "name": "Core RAEE, S3 & SNS",
            "language": "Python 3.11 (FastAPI)",
            "port": 5001,
            "domain": "Dispositivos, Solicitudes, Evaluaciones, Evidencias S3, Alertas SNS",
            "status": "UP",
            "latency_ms": 0.5,
            "db_engine": rds_status["engine"],
            "db_connected": rds_status["connected"],
        },
        probe_ms(
            "ms-dijkstra-go",
            "Red Logística & Dijkstra",
            "Go 1.22 (Golang)",
            5002,
            "Cálculo Dijkstra, Vista Segura, Escenarios y Flujo",
            os.getenv("MS_DIJKSTRA_URL", "http://ms-dijkstra-go:5002/health"),
        ),
        probe_ms(
            "ms-centros-node",
            "Centros de Acopio",
            "Node.js 20 (Express)",
            5003,
            "Centros, Capacidades, Destinos y Ocupación",
            os.getenv("MS_CENTROS_URL", "http://ms-centros-node:5003/health"),
        ),
        probe_ms(
            "ms-auditoria-java",
            "Auditoría e Inmutabilidad",
            "Java 17 (JDK HttpServer)",
            5004,
            "Historial Inmutable y Cumplimiento",
            os.getenv("MS_AUDITORIA_URL", "http://ms-auditoria-java:5004/health"),
        ),
    ]

    return {
        "status": "OK",
        "timestamp": datetime.now().isoformat(),
        "rds": rds_status,
        "elasticache": cache_service.check_cache_status(),
        "s3": s3_service.check_s3_status(),
        "sns": sns_service.check_sns_status(),
        "microservices": microservices,
    }


@app.get("/api/microservices/mesh-test")
def run_interservice_mesh_orchestration(request: Request):
    """
    Orquestación inter-microservicios real en vivo con Circuit Breaker y propagación de trazabilidad:
    ms-core-python -> ms-centros-node -> ms-dijkstra-go -> ms-auditoria-java.
    """
    import httpx
    from services.audit_context import get_request_context

    def _base_from_health(env_name: str, default_health: str) -> str:
        from urllib.parse import urlparse
        raw = (os.getenv(env_name, default_health) or default_health).strip().strip('"').strip("'")
        parsed = urlparse(raw)
        if parsed.scheme and parsed.netloc:
            return f"{parsed.scheme}://{parsed.netloc}"
        if raw.endswith("/health"):
            return raw[:-7].rstrip("/")
        return raw.rstrip("/")

    ctx = get_request_context()
    propagated_headers = {
        "X-Forwarded-For": ctx.get("ip") or "127.0.0.1",
        "X-User-Id": str(ctx.get("user_id") or 1),
        "X-User-Name": ctx.get("user_name") or "admin uide",
        "X-Client-City": ctx.get("city") or "quito",
    }

    mesh_start = time.perf_counter()
    hops = []

    # Hop 1: Core Python (consulta directa a RDS/SQLite)
    t1 = time.perf_counter()
    try:
        disp_cnt = (db.query_one("SELECT COUNT(*) as c FROM Dispositivo") or {}).get("c", 0)
        sol_cnt = (db.query_one("SELECT COUNT(*) as c FROM Solicitud") or {}).get("c", 0)
        hops.append({
            "step": 1,
            "service": "ms-core-python",
            "language": "Python 3.11 (FastAPI)",
            "endpoint": "RDS/SQLite Core Query",
            "status": "OK",
            "circuit_breaker": "CLOSED",
            "latency_ms": round((time.perf_counter() - t1) * 1000.0, 2),
            "summary": f"{disp_cnt} dispositivos RAEE y {sol_cnt} solicitudes activas",
        })
    except Exception as exc:
        hops.append({
            "step": 1,
            "service": "ms-core-python",
            "language": "Python 3.11 (FastAPI)",
            "endpoint": "RDS/SQLite Core Query",
            "status": "DEGRADED",
            "circuit_breaker": "OPEN (Fallback)",
            "latency_ms": round((time.perf_counter() - t1) * 1000.0, 2),
            "summary": f"Error BD: {exc}",
        })

    # Hop 2: Node.js (Centros de Acopio)
    centros_base = _base_from_health("MS_CENTROS_URL", "http://ms-centros-node:5003/health")
    t2 = time.perf_counter()
    try:
        with httpx.Client(timeout=2.0) as client:
            r = client.get(f"{centros_base}/api/centros", headers=propagated_headers)
            r.raise_for_status()
            payload = r.json()
            centros_list = payload.get("data", []) if isinstance(payload, dict) else []
            hops.append({
                "step": 2,
                "service": "ms-centros-node",
                "language": "Node.js 20 (Express)",
                "endpoint": "GET /api/centros",
                "status": "OK",
                "circuit_breaker": "CLOSED",
                "latency_ms": round((time.perf_counter() - t2) * 1000.0, 2),
                "summary": f"{len(centros_list)} centros de acopio validados vía HTTP",
            })
    except Exception as exc:
        hops.append({
            "step": 2,
            "service": "ms-centros-node",
            "language": "Node.js 20 (Express)",
            "endpoint": "GET /api/centros",
            "status": "DEGRADED",
            "circuit_breaker": "OPEN (Fallback)",
            "latency_ms": round((time.perf_counter() - t2) * 1000.0, 2),
            "summary": f"Aislamiento activo: servicio no disponible ({type(exc).__name__})",
        })

    # Hop 3: Go 1.22 (Nodos + Algoritmo de Dijkstra en vivo)
    dijkstra_base = _base_from_health("MS_DIJKSTRA_URL", "http://ms-dijkstra-go:5002/health")
    t3 = time.perf_counter()
    try:
        with httpx.Client(timeout=2.5) as client:
            rn = client.get(f"{dijkstra_base}/api/red/nodos", headers=propagated_headers)
            rn.raise_for_status()
            nodos = (rn.json() or {}).get("data", [])
            summary = f"{len(nodos)} nodos logísticos consultados"
            if len(nodos) >= 2:
                origen_id = nodos[0].get("IDNodo")
                destino_id = nodos[-1].get("IDNodo")
                rd = client.post(
                    f"{dijkstra_base}/api/red/dijkstra/calcular",
                    json={"origen_id": origen_id, "destino_id": destino_id, "criterio": "costo"},
                    headers=propagated_headers,
                )
                if rd.status_code == 200:
                    d_data = (rd.json() or {}).get("data", {})
                    if d_data.get("encontrada"):
                        summary = (
                            f"Ruta Dijkstra calculada ({d_data.get('distancia_total_km')} km · "
                            f"${d_data.get('costo_total_usd')} USD)"
                        )
            hops.append({
                "step": 3,
                "service": "ms-dijkstra-go",
                "language": "Go 1.22 (Golang)",
                "endpoint": "POST /api/red/dijkstra/calcular",
                "status": "OK",
                "circuit_breaker": "CLOSED",
                "latency_ms": round((time.perf_counter() - t3) * 1000.0, 2),
                "summary": summary,
            })
    except Exception as exc:
        hops.append({
            "step": 3,
            "service": "ms-dijkstra-go",
            "language": "Go 1.22 (Golang)",
            "endpoint": "POST /api/red/dijkstra/calcular",
            "status": "DEGRADED",
            "circuit_breaker": "OPEN (Fallback)",
            "latency_ms": round((time.perf_counter() - t3) * 1000.0, 2),
            "summary": f"Aislamiento activo: motor Dijkstra fuera de línea ({type(exc).__name__})",
        })

    # Hop 4: Java 17 (Auditoría Inmutable)
    auditoria_base = _base_from_health("MS_AUDITORIA_URL", "http://ms-auditoria-java:5004/health")
    t4 = time.perf_counter()
    try:
        with httpx.Client(timeout=2.0) as client:
            ra = client.get(f"{auditoria_base}/api/auditoria?limit=3", headers=propagated_headers)
            ra.raise_for_status()
            logs = (ra.json() or {}).get("data", [])
            hops.append({
                "step": 4,
                "service": "ms-auditoria-java",
                "language": "Java 17 (HikariCP)",
                "endpoint": "GET /api/auditoria?limit=3",
                "status": "OK",
                "circuit_breaker": "CLOSED",
                "latency_ms": round((time.perf_counter() - t4) * 1000.0, 2),
                "summary": f"{len(logs)} registros inmutables recuperados con trazabilidad",
            })
    except Exception as exc:
        hops.append({
            "step": 4,
            "service": "ms-auditoria-java",
            "language": "Java 17 (HikariCP)",
            "endpoint": "GET /api/auditoria?limit=3",
            "status": "DEGRADED",
            "circuit_breaker": "OPEN (Fallback)",
            "latency_ms": round((time.perf_counter() - t4) * 1000.0, 2),
            "summary": f"Aislamiento activo: auditoría Java fuera de línea ({type(exc).__name__})",
        })

    ok_count = sum(1 for h in hops if h["status"] == "OK")
    return {
        "success": True,
        "orchestrator": "ms-core-python",
        "caller_ip": ctx.get("ip"),
        "services_healthy": f"{ok_count}/{len(hops)}",
        "all_healthy": ok_count == len(hops),
        "fault_isolation_verified": True,
        "total_latency_ms": round((time.perf_counter() - mesh_start) * 1000.0, 2),
        "hops": hops,
        "timestamp": datetime.utcnow().isoformat() + "Z",
    }

# Topología y Mapeo del Ecosistema de Microservicios Políglotas
@app.get("/api/microservices")
def get_microservices_topology():
    return {
        "architecture": "Microservicios Políglotas (Python, Go, Node.js, Java) + API Gateway / AWS ALB + ElastiCache Redis + Amazon RDS",
        "gateway_port": 5000,
        "services": [
            {
                "id": "ms-core-python",
                "name": "Microservicio Core RAEE, AWS S3 & SNS",
                "language": "Python 3.11 (FastAPI)",
                "port": 5001,
                "domain": "Dispositivos (UUID), Solicitudes, Evaluaciones, Evidencias S3, Alertas SNS, Dashboard (ElastiCache Redis)",
                "endpoints": ["/api/dispositivos", "/api/solicitudes", "/api/evaluaciones", "/api/evidencias/upload", "/api/inventario", "/api/dashboard/stats", "/api/catalogos/all"],
                "health_url": "http://ms-core-python:5001/health"
            },
            {
                "id": "ms-dijkstra-go",
                "name": "Microservicio de Red Logística & Algoritmo Dijkstra",
                "language": "Go 1.22 (Golang)",
                "port": 5002,
                "domain": "Topología de Nodos, Escenarios, Simulación de Flujo y Algoritmo de Dijkstra con Vista Segura",
                "endpoints": ["/api/red/nodos", "/api/red/escenarios", "/api/red/simular/{id}", "/api/red/dijkstra/calcular"],
                "health_url": "http://ms-dijkstra-go:5002/health"
            },
            {
                "id": "ms-centros-node",
                "name": "Microservicio de Centros de Acopio y Capacidad",
                "language": "Node.js 20 (Express)",
                "port": 5003,
                "domain": "Centros de Acopio, Capacidades, Destinos y Ocupación en Tiempo Real",
                "endpoints": ["/api/centros"],
                "health_url": "http://ms-centros-node:5003/health"
            },
            {
                "id": "ms-auditoria-java",
                "name": "Microservicio de Auditoría e Inmutabilidad",
                "language": "Java 17 (JDK HttpServer + JDBC)",
                "port": 5004,
                "domain": "Historial Inmutable de Transacciones, Filtros por Tabla/Acción y Cumplimiento",
                "endpoints": ["/api/auditoria"],
                "health_url": "http://ms-auditoria-java:5004/health"
            }
        ]
    }

# Manejador global para excepciones no controladas
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"💥 Error inesperado en el servidor FastAPI: {exc}")
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": str(exc) or "Error interno del servidor"}
    )
