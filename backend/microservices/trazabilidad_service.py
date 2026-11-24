"""
Microservicio 1: Trazabilidad & RAEE Service (EcoRAEE Cloud)
Puerto Asignado: 5001
Dominio: Gestión de Dispositivos RAEE, Ciclo de Vida, Estados, Lotes y UUIDs de Trazabilidad.
"""
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import dispositivos, catalogos
from db import database as db

app = FastAPI(
    title="EcoRAEE - Microservicio de Trazabilidad & RAEE",
    description="Microservicio especializado en la custodia, catalogación y ciclo de vida de residuos RAEE.",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dispositivos.router, prefix="/api")
app.include_router(catalogos.router, prefix="/api")

@app.get("/")
@app.get("/health")
def health():
    return {
        "microservicio": "trazabilidad-service",
        "dominio": "Custodia y Dispositivos RAEE (UUIDs, Estados, Lotes)",
        "puerto": 5001,
        "status": "UP",
        "endpoints": ["/api/dispositivos", "/api/catalogos"]
    }

if __name__ == "__main__":
    import uvicorn
    db.init_db()
    print("🚀 Iniciando Microservicio de Trazabilidad en puerto 5001...")
    uvicorn.run(app, host="0.0.0.0", port=5001)
