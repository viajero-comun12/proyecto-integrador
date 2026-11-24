"""
Microservicio 4: Auditoría & Dashboard Analytics Service (EcoRAEE Cloud)
Puerto Asignado: 5004
Dominio: Métricas de Economía Circular, Indicadores de Gestión y Auditoría Inmutable de Transacciones.
"""
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import dashboard, auditoria
from db import database as db

app = FastAPI(
    title="EcoRAEE - Microservicio de Auditoría & Analytics",
    description="Microservicio de métricas circulares, KPIs del dashboard y registro inmutable de auditoría.",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router, prefix="/api")
app.include_router(auditoria.router, prefix="/api")

@app.get("/")
@app.get("/health")
def health():
    return {
        "microservicio": "auditoria-analytics-service",
        "dominio": "Dashboard KPIs y Registro Inmutable de Auditoría",
        "puerto": 5004,
        "status": "UP",
        "endpoints": [
            "/api/dashboard/stats", 
            "/api/auditoria"
        ]
    }

if __name__ == "__main__":
    import uvicorn
    db.init_db()
    print("🚀 Iniciando Microservicio de Auditoría & Analytics en puerto 5004...")
    uvicorn.run(app, host="0.0.0.0", port=5004)
