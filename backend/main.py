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
    db_type = db.get_db_type()
    db_desc = {
        "sqlite": "SQLite Local (ecoraee.db)",
        "postgres": "Amazon RDS (PostgreSQL Relational Database)",
        "mysql": "Amazon RDS (MySQL Relational Database)"
    }.get(db_type, db_type)

    s3_bucket = os.getenv("AWS_S3_BUCKET_EVIDENCIAS", "ecoraee-evidencias-bucket")
    sns_topic = os.getenv("AWS_SNS_TOPIC_ARN", "Simulado / Local")

    return {
        "status": "OK",
        "service": "EcoRAEE Cloud Backend API & Microservices Gateway (Python / FastAPI)",
        "cloud_provider": "Amazon Web Services (AWS)",
        "compute": "Amazon EC2",
        "storage_evidencias": f"Amazon S3 ({s3_bucket})",
        "database": db_desc,
        "messaging_sns": sns_topic,
        "version": "2.0.0",
        "timestamp": datetime.now().isoformat()
    }

# Topología y Mapeo del Ecosistema de Microservicios
@app.get("/api/microservices")
def get_microservices_topology():
    return {
        "architecture": "Microservicios Desacoplados & API Gateway",
        "gateway_port": 5000,
        "services": [
            {
                "id": "ms-trazabilidad",
                "name": "Microservicio de Trazabilidad & RAEE",
                "port": 5001,
                "domain": "Dispositivos, Estados, Lotes, Clasificación, UUIDs",
                "endpoints": ["/api/dispositivos", "/api/catalogos"],
                "health_url": "http://localhost:5001/health"
            },
            {
                "id": "ms-logistica",
                "name": "Microservicio de Logística & Rutas Seguras",
                "port": 5002,
                "domain": "Solicitudes, Movimientos, Topología de Nodos, Aristas, Algoritmo Dijkstra",
                "endpoints": ["/api/solicitudes", "/api/movimientos", "/api/red/dijkstra", "/api/centros"],
                "health_url": "http://localhost:5002/health"
            },
            {
                "id": "ms-evidencias",
                "name": "Microservicio de Evidencias S3 & Alertas Cloud",
                "port": 5003,
                "domain": "Subida a Amazon S3, Evaluaciones Técnicas, Inventario físico, Eventos Amazon SNS",
                "endpoints": ["/api/evidencias/upload", "/api/evaluaciones", "/api/inventario"],
                "health_url": "http://localhost:5003/health"
            },
            {
                "id": "ms-auditoria",
                "name": "Microservicio de Auditoría & Analytics",
                "port": 5004,
                "domain": "Dashboard KPIs, Indicadores Circulares, Auditoría Inmutable",
                "endpoints": ["/api/dashboard/stats", "/api/auditoria"],
                "health_url": "http://localhost:5004/health"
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
