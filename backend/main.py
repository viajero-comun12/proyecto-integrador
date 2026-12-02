from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager
from datetime import datetime
import os
import sys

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

# CORS Middleware (permite frontend Vite en S3, CloudFront o localhost)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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

    return {
        "status": "OK" if db_diag["connected"] else "DEGRADED",
        "service": "EcoRAEE Cloud Backend API & Microservices Gateway (Python / FastAPI)",
        "cloud_provider": "Amazon Web Services (AWS)",
        "compute": "Amazon EC2",
        "storage_evidencias": f"Amazon S3 ({s3_bucket})",
        "database": db_desc,
        "database_live": db_diag,
        "messaging_sns": sns_topic,
        "version": "2.1.0",
        "timestamp": datetime.now().isoformat()
    }


@app.get("/api/health/diagnostics")
def full_aws_diagnostics():
    """Diagnóstico completo en tiempo real de RDS, S3, SNS y los 4 microservicios políglotas."""
    import httpx
    from services import s3_service, sns_service, cache_service

    def probe_ms(service_id: str, name: str, language: str, port: int, domain: str, url: str):
        try:
            with httpx.Client(timeout=1.5) as client:
                r = client.get(url)
                if r.status_code == 200:
                    payload = r.json()
                    return {
                        "id": service_id,
                        "name": name,
                        "language": language,
                        "port": port,
                        "domain": domain,
                        "status": "UP",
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
