from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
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
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Inicializar Base de Datos SQLite (29 tablas y datos de prueba si no existen)
    db.init_db()
    yield

app = FastAPI(
    title="EcoRAEE Cloud API",
    description="Backend en Python y FastAPI para la plataforma de trazabilidad RAEE",
    version="1.0.0",
    lifespan=lifespan
)

# CORS Middleware (permite frontend Vite en puerto 5173 o cualquier origen)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
]

for r in api_routers:
    app.include_router(r, prefix="/api")

# Endpoint Health Check
@app.get("/api/health")
@app.get("/health")
def health_check():
    return {
        "status": "OK",
        "service": "EcoRAEE Cloud Backend API (Python / FastAPI)",
        "database": "SQLite (Python standard library sqlite3)",
        "version": "1.0.0",
        "timestamp": datetime.now().isoformat()
    }

# Manejador global para excepciones no controladas
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"💥 Error inesperado en el servidor FastAPI: {exc}")
    return JSONResponse(
        status_code=500,
        content={"success": False, "message": str(exc) or "Error interno del servidor"}
    )

