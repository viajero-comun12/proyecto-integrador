import sys
import os
import time

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))

from fastapi.testclient import TestClient
from main import app
from db import database as db

# Ensure DB is initialized
db.init_db()

client = TestClient(app)

print("===============================================================")
print("🧪 TEST DE INTEGRACIÓN FASTAPI - EcoRAEE Cloud Backend Python")
print("===============================================================\n")

# 1. Health check
res = client.get("/api/health")
assert res.status_code == 200, f"Health check failed: {res.text}"
print("✅ 1. Health check OK:", res.json()["service"])

# 2. Catálogos
res = client.get("/api/catalogos/all")
assert res.status_code == 200
data = res.json()["data"]
print(f"✅ 2. Catálogos cargados: {len(data['categorias'])} categorías, {len(data['marcas'])} marcas, {len(data['centros'])} centros")

# 3. Dashboard Stats
res = client.get("/api/dashboard/stats")
assert res.status_code == 200
kpis = res.json()["data"]["kpis"]
print(f"✅ 3. Dashboard KPIs OK: {kpis['totalDispositivos']} RAEE, {kpis['totalCentros']} centros, {kpis['totalSolicitudes']} solicitudes")

# 4. Listar Dispositivos
res = client.get("/api/dispositivos")
assert res.status_code == 200
print(f"✅ 4. Dispositivos listados: {res.json()['count']} encontrados")

# 5. Crear Dispositivo RAEE
test_serial = f"TEST-FASTAPI-{int(time.time())}"
new_device_payload = {
    "NumeroSerie": test_serial,
    "Clasificacion": "Línea Gris / Laptop FastAPI",
    "IDCategoria": 1,
    "IDMarca": 1,
    "IDCondicion": 1,
    "IDLote": 1,
    "IDCentro": 1,
    "IDUsuario": 1,
    "EstadoInicial": "Registrado"
}
res = client.post("/api/dispositivos", json=new_device_payload)
assert res.status_code == 201, f"Create dispositivo failed: {res.text}"
created_device = res.json()["data"]
dev_id = created_device["IDDispositivo"]
print(f"✅ 5. Dispositivo creado exitosamente: ID {dev_id} ({test_serial})")

# 6. Detalle Dispositivo y Trazabilidad
res = client.get(f"/api/dispositivos/{dev_id}")
assert res.status_code == 200
detail = res.json()["data"]
assert len(detail["historial"]) >= 1
print(f"✅ 6. Detalle del dispositivo y timeline OK ({len(detail['historial'])} estados en historial)")

# 7. Actualizar Dispositivo y avanzar trazabilidad
res = client.put(f"/api/dispositivos/{dev_id}", json={"Clasificacion": "Línea Gris / Actualizada", "NuevoEstado": "En Diagnóstico Técnico"})
assert res.status_code == 200
print("✅ 7. Dispositivo actualizado y nuevo estado registrado en timeline")

# 8. Agregar estado explícito
res = client.post(f"/api/dispositivos/{dev_id}/estados", json={"estado": "Aprobado para Reúso"})
assert res.status_code == 200
print("✅ 8. Estado de trazabilidad agregado vía POST /estados")

# 9. Solicitudes
res = client.get("/api/solicitudes")
assert res.status_code == 200
print(f"✅ 9. Solicitudes listadas: {res.json()['count']} solicitudes")

# 10. Crear Solicitud con Recolección
sol_payload = {
    "IDUsuario": 1,
    "IDCentro": 1,
    "Estado": "Pendiente",
    "CrearRecoleccion": True,
    "DireccionRecoleccion": "Av. Test 123",
    "NombreTransportista": "EcoLogística Test",
    "Observaciones": "Prueba FastAPI"
}
res = client.post("/api/solicitudes", json=sol_payload)
assert res.status_code == 201
sol_id = res.json()["data"]["IDSolicitud"]
print(f"✅ 10. Solicitud y recolección creadas: Solicitud #{sol_id}")

# 11. Recepción en planta
res = client.post("/api/movimientos/recepcion", json={"IDSolicitud": sol_id})
assert res.status_code == 201
print("✅ 11. Recepción confirmada en planta para Solicitud")

# 12. Evaluaciones Técnicas
res = client.get("/api/evaluaciones")
assert res.status_code == 200
print(f"✅ 12. Evaluaciones listadas: {res.json()['count']} evaluaciones")

# 13. Crear Evaluación con Evidencia S3
eval_payload = {
    "IDUsuario": 3,
    "IDDispositivo": dev_id,
    "Diagnostico": "Placa testeada OK con FastAPI TestClient",
    "CostoEstimado": 35.50,
    "Evidencias": [
        {"RutaURL_S3": "s3://ecoraee-evidencias/test/fastapi-board.jpg", "Tipo": "Fotografía"}
    ]
}
res = client.post("/api/evaluaciones", json=eval_payload)
assert res.status_code == 201
print("✅ 13. Evaluación técnica con evidencias S3 creada exitosamente")

# 14. Centros
res = client.get("/api/centros")
assert res.status_code == 200
print(f"✅ 14. Centros de acopio listados: {res.json()['count']} centros")

# 15. Inventario y Alertas
res = client.get("/api/inventario")
assert res.status_code == 200
res_alt = client.get("/api/inventario/alertas")
assert res_alt.status_code == 200
print(f"✅ 15. Inventario físico ({res.json()['count']} slots) y Alertas ({res_alt.json()['count']} alertas) OK")

# 16. Red y Simulación de Flujo
res = client.get("/api/red/escenarios")
assert res.status_code == 200
esc_id = res.json()["data"][0]["IDEscenario"]
res_sim = client.post(f"/api/red/simular/{esc_id}")
assert res_sim.status_code == 200
sim_data = res_sim.json()["data"]
print(f"✅ 16. Simulación de Flujo Máximo ejecutada: Flujo={sim_data['FlujoMax']}, Costo=${sim_data['CostoMinTotal']}")

# 17. Auditoría
res = client.get("/api/auditoria")
assert res.status_code == 200
print(f"✅ 17. Auditoría registrada en base de datos: {res.json()['count']} logs de operaciones")

# 18. Eliminar dispositivo de prueba
res = client.delete(f"/api/dispositivos/{dev_id}")
assert res.status_code == 200
print(f"✅ 18. Dispositivo de prueba #{dev_id} eliminado y limpiado correctamente")

print("\n===============================================================")
print("🎉 ¡TODAS LAS PRUEBAS DEL BACKEND FASTAPI PASARON CON ÉXITO! (18/18)")
print("===============================================================")

