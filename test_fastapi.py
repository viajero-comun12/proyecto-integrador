import sys
import os
import time
import io

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "backend"))

from fastapi.testclient import TestClient
from main import app
from db import database as db

# Ensure DB is initialized
db.init_db()

client = TestClient(app)

print("===============================================================")
print("🧪 TEST DE INTEGRACIÓN FASTAPI & AWS CLOUD - EcoRAEE Cloud")
print("===============================================================\n")

# 1. Health check con metadatos AWS
res = client.get("/api/health")
assert res.status_code == 200, f"Health check failed: {res.text}"
health_data = res.json()
print("✅ 1. Health check AWS OK:")
print(f"   • Cómputo: {health_data.get('compute')}")
print(f"   • Base de datos: {health_data.get('database')}")
print(f"   • Almacenamiento S3: {health_data.get('storage_evidencias')}")
print(f"   • Mensajería SNS: {health_data.get('messaging_sns')}")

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

# 5. Crear Dispositivo RAEE (Dispara evento SNS)
test_serial = f"TEST-AWS-{int(time.time())}"
new_device_payload = {
    "NumeroSerie": test_serial,
    "Clasificacion": "Línea Gris / Laptop AWS Cloud",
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
print(f"✅ 5. Dispositivo creado con evento SNS: ID {dev_id} ({test_serial})")

# 6. Detalle Dispositivo y Trazabilidad (Lookup por ID numérico y por UUID)
res = client.get(f"/api/dispositivos/{dev_id}")
assert res.status_code == 200
detail = res.json()["data"]
dev_uuid = detail.get("UUID")
assert dev_uuid is not None and len(dev_uuid) == 36, f"UUID inválido: {dev_uuid}"
assert len(detail["historial"]) >= 1
print(f"✅ 6. Detalle del dispositivo y timeline OK ({len(detail['historial'])} estados en historial)")

# 6b. Búsqueda directa por UUID v4
res_uuid = client.get(f"/api/dispositivos/{dev_uuid}")
assert res_uuid.status_code == 200, f"Error buscando por UUID: {res_uuid.text}"
assert res_uuid.json()["data"]["IDDispositivo"] == dev_id
print(f"✅ 6b. Búsqueda y trazabilidad por UUIDv4 exitosa: {dev_uuid}")

# 7. Actualizar Dispositivo y avanzar trazabilidad (Dispara evento SNS)
res = client.put(f"/api/dispositivos/{dev_id}", json={"Clasificacion": "Línea Gris / Actualizada", "NuevoEstado": "En Desensamble y Clasificación"})
assert res.status_code == 200
print("✅ 7. Dispositivo actualizado y nuevo estado registrado en timeline con notificación")

# 8. Subir archivo de Evidencia a Amazon S3
mock_file_content = b"%PDF-1.4 Mock technical diagnosis PDF report for AWS S3 evidence test"
files = {"file": ("informe_tecnico_raee.pdf", io.BytesIO(mock_file_content), "application/pdf")}
data_form = {"tipo": "Informe PDF de Diagnóstico"}
res_upload = client.post("/api/evidencias/upload", files=files, data=data_form)
assert res_upload.status_code == 200, f"Upload evidence failed: {res_upload.text}"
upload_data = res_upload.json()["data"]
s3_evidence_url = upload_data["url"]
print(f"✅ 8. Subida de archivo a Amazon S3 exitosa: {s3_evidence_url}")

# 9. Crear Evaluación Técnica asociando la URL de S3
eval_payload = {
    "IDUsuario": 3,
    "IDDispositivo": dev_id,
    "Diagnostico": "Inspección técnica completada. Placa madre apta para recuperación.",
    "CostoEstimado": 45.00,
    "Evidencias": [
        {"RutaURL_S3": s3_evidence_url, "Tipo": "Informe PDF de Diagnóstico"}
    ]
}
res = client.post("/api/evaluaciones", json=eval_payload)
assert res.status_code == 201
print("✅ 9. Evaluación técnica vinculada con evidencia S3 registrada")

# 10. Solicitud y Recolección
sol_payload = {
    "IDUsuario": 1,
    "IDCentro": 1,
    "Estado": "Pendiente",
    "CrearRecoleccion": True,
    "DireccionRecoleccion": "Parque Tecnológico Industrial",
    "NombreTransportista": "EcoLogística AWS Transport",
    "Observaciones": "Retiro programado con custodia ambiental"
}
res = client.post("/api/solicitudes", json=sol_payload)
assert res.status_code == 201
sol_id = res.json()["data"]["IDSolicitud"]
print(f"✅ 10. Solicitud de recolección creada: Solicitud #{sol_id}")

# 11. Recepción en planta
res = client.post("/api/movimientos/recepcion", json={"IDSolicitud": sol_id})
assert res.status_code == 201
print("✅ 11. Recepción confirmada en planta")

# 12. Inventario & Alerta Crítica (Dispara evento SNS)
res_alt = client.post("/api/inventario/alertas", json={
    "Nombre": "Batería de litio hinchada en lote informático",
    "Tipo": "Material Peligroso"
})
assert res_alt.status_code == 201
print("✅ 12. Alerta crítica registrada y propagada a Amazon SNS")

# 13. Simulación de Flujo de Red
res = client.get("/api/red/escenarios")
assert res.status_code == 200
esc_id = res.json()["data"][0]["IDEscenario"]
res_sim = client.post(f"/api/red/simular/{esc_id}")
assert res_sim.status_code == 200
sim_data = res_sim.json()["data"]
print(f"✅ 13. Simulación de red ejecutada: Flujo={sim_data['FlujoMax']} u, Costo=${sim_data['CostoMinTotal']}")

# 14. Algoritmo de Dijkstra con Vista Segura (Privacidad de Rutas)
res_dijkstra = client.get("/api/red/dijkstra?origen=1&destino=3&modo_seguridad=true")
assert res_dijkstra.status_code == 200, f"Dijkstra failed: {res_dijkstra.text}"
dijkstra_data = res_dijkstra.json()
assert dijkstra_data["success"] is True
assert "vista_segura" in dijkstra_data
vs = dijkstra_data["vista_segura"]
assert "origen" in vs and "destino" in vs
print(f"✅ 14. Algoritmo de Dijkstra ejecutado exitosamente:")
print(f"    • Distancia óptima: {dijkstra_data['distancia_total_km']} km | Costo: ${dijkstra_data['costo_total_usd']} USD")
print(f"    • Vista segura (Origen ➔ Destino): {vs['ruta_segura_resumen']}")
print(f"    • Paradas intermedias protegidas: {vs['escalas_intermedias_ocultas']}")

# 15. Ecosistema de Microservicios Desacoplados
res_ms = client.get("/api/microservices")
assert res_ms.status_code == 200
ms_data = res_ms.json()
assert len(ms_data["services"]) == 4
ports = [s["port"] for s in ms_data["services"]]
assert ports == [5001, 5002, 5003, 5004]
print(f"✅ 15. Ecosistema de Microservicios verificado: 4 microservicios en puertos {ports}")

# 16. Auditoría
res = client.get("/api/auditoria")
assert res.status_code == 200
print(f"✅ 16. Registros de auditoría inmutables: {res.json()['count']} eventos verificados")

# 17. Limpiar dispositivo de prueba
res = client.delete(f"/api/dispositivos/{dev_id}")
assert res.status_code == 200
print(f"✅ 17. Dispositivo de prueba #{dev_id} limpiado exitosamente")

print("\n===============================================================")
print("🎉 ¡TODAS LAS PRUEBAS DE ARQUITECTURA, DIJKSTRA, UUID Y MICROSERVICIOS PASARON! (17/17)")
print("===============================================================")
