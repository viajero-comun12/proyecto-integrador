"""
Microservicio 2: Logística & Rutas Seguras Service (EcoRAEE Cloud)
Puerto Asignado: 5002
Dominio: Solicitudes de Retiro, Movimientos de Transporte, Nodos, Aristas y Algoritmo de Dijkstra con Privacidad.
"""
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import solicitudes, movimientos, red_flujo, centros
from db import database as db

app = FastAPI(
    title="EcoRAEE - Microservicio de Logística & Rutas Seguras",
    description="Microservicio de transporte, programación de recolecciones y optimización de rutas Dijkstra.",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(solicitudes.router, prefix="/api")
app.include_router(movimientos.router, prefix="/api")
app.include_router(red_flujo.router, prefix="/api")
app.include_router(centros.router, prefix="/api")

@app.get("/")
@app.get("/health")
def health():
    return {
        "microservicio": "logistica-rutas-service",
        "dominio": "Logística, Transporte y Algoritmo Dijkstra con Privacidad",
        "puerto": 5002,
        "status": "UP",
        "endpoints": [
            "/api/solicitudes", 
            "/api/movimientos", 
            "/api/red/escenarios", 
            "/api/red/dijkstra", 
            "/api/centros"
        ]
    }

if __name__ == "__main__":
    import uvicorn
    db.init_db()
    print("🚀 Iniciando Microservicio de Logística & Rutas en puerto 5002...")
    uvicorn.run(app, host="0.0.0.0", port=5002)
