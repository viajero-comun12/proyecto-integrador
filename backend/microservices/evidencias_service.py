"""
Microservicio 3: Evidencias S3 & Alertas SNS Service (EcoRAEE Cloud)
Puerto Asignado: 5003
Dominio: Carga de Archivos a Amazon S3, Evaluaciones Técnicas, Inventario y Publicación de Alertas a Amazon SNS.
"""
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import evaluaciones, evidencias, inventario
from db import database as db

app = FastAPI(
    title="EcoRAEE - Microservicio de Evidencias S3 & Alertas Cloud",
    description="Microservicio desacoplado para almacenamiento de objetos AWS S3 y mensajería reactiva AWS SNS.",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(evaluaciones.router, prefix="/api")
app.include_router(evidencias.router, prefix="/api")
app.include_router(inventario.router, prefix="/api")

@app.get("/")
@app.get("/health")
def health():
    return {
        "microservicio": "evidencias-alertas-service",
        "dominio": "Almacenamiento Amazon S3 y Notificaciones Amazon SNS",
        "puerto": 5003,
        "status": "UP",
        "endpoints": [
            "/api/evidencias/upload", 
            "/api/evaluaciones", 
            "/api/inventario"
        ]
    }

if __name__ == "__main__":
    import uvicorn
    db.init_db()
    print("🚀 Iniciando Microservicio de Evidencias S3 & Alertas en puerto 5003...")
    uvicorn.run(app, host="0.0.0.0", port=5003)
