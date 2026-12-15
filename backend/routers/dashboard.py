import time
from fastapi import APIRouter, HTTPException, Query
from db import database as db
from services.cache_service import cache_get, cache_set

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

# Pesos promedio estimados por categoría RAEE (kg/unidad) según guías ONU/UIT
_CATEGORY_WEIGHT_KG = {
    "tic": 4.5,
    "informática": 4.5,
    "computadoras": 4.5,
    "redes": 3.2,
    "celulares": 0.4,
    "periféricos": 3.8,
    "grandes electrodomésticos": 35.0,
    "pequeños electrodomésticos": 3.0,
    "electrónicos de consumo": 8.5,
    "herramientas": 4.0,
}


def _estimate_weight_kg(category_name: str) -> float:
    name_l = (category_name or "").lower()
    for key, weight in _CATEGORY_WEIGHT_KG.items():
        if key in name_l:
            return weight
    return 5.0


@router.get("/stats")
def get_stats(refresh: bool = Query(default=False, description="Forzar recálculo omitiendo caché Redis")):
    t0 = time.perf_counter()
    try:
        if not refresh:
            cached = cache_get("dashboard:stats")
            if cached is not None:
                latency_ms = round((time.perf_counter() - t0) * 1000, 1)
                return {
                    "success": True,
                    "cache": "HIT (ElastiCache Redis)",
                    "latency_ms": latency_ms,
                    "kpi_target_ms": 2000,
                    "data": cached,
                }
        # Totales principales
        disp_row = db.query_one("SELECT COUNT(*) as total FROM Dispositivo")
        total_dispositivos = disp_row["total"] if disp_row else 0

        sol_row = db.query_one("SELECT COUNT(*) as total FROM Solicitud")
        total_solicitudes = sol_row["total"] if sol_row else 0

        cen_row = db.query_one("SELECT COUNT(*) as total FROM Centro")
        total_centros = cen_row["total"] if cen_row else 0

        alt_row = db.query_one("SELECT COUNT(*) as total FROM Alerta WHERE Activa = 1")
        total_alertas_activas = alt_row["total"] if alt_row else 0

        eval_row = db.query_one("SELECT COUNT(*) as total FROM EvaluacionTecnica")
        total_evaluaciones = eval_row["total"] if eval_row else 0

        lot_row = db.query_one("SELECT COUNT(*) as total FROM Lote")
        total_lotes = lot_row["total"] if lot_row else 0

        # Métricas de flujo
        flujo_simulado = db.query_one("SELECT SUM(FlujoMax) as maxFlujo, SUM(CostoMinTotal) as costoTotal FROM ResultadoFlujo")

        # Distribución por Categoría de RAEE
        por_categoria = db.query_all("""
            SELECT c.NombreCategoria as name, COUNT(d.IDDispositivo) as value
            FROM Categoria c
            LEFT JOIN Dispositivo d ON c.IDCategoria = d.IDCategoria
            GROUP BY c.IDCategoria, c.NombreCategoria
            ORDER BY value DESC
        """)

        # Distribución por Condición
        por_condicion = db.query_all("""
            SELECT cd.NombreCondicion as name, COUNT(d.IDDispositivo) as value
            FROM Condicion cd
            LEFT JOIN Dispositivo d ON cd.IDCondicion = d.IDCondicion
            GROUP BY cd.IDCondicion, cd.NombreCondicion
            ORDER BY value DESC
        """)

        # Distribución por Centro de Acopio
        por_centro = db.query_all("""
            SELECT ct.Nombre as name, COUNT(d.IDDispositivo) as total
            FROM Centro ct
            LEFT JOIN Dispositivo d ON ct.IDCentro = d.IDCentro
            GROUP BY ct.IDCentro, ct.Nombre
            ORDER BY total DESC
        """)

        # Solicitudes por Estado
        solicitudes_por_estado = db.query_all("""
            SELECT Estado as estado, COUNT(*) as cantidad
            FROM Solicitud
            GROUP BY Estado
        """)

        # Dispositivos recientes
        dispositivos_recientes = db.query_all("""
            SELECT d.IDDispositivo, d.NumeroSerie, d.Clasificacion, c.NombreCategoria, m.NombreMarca, cd.NombreCondicion, ct.Nombre as Centro, d.FechaRegistro
            FROM Dispositivo d
            JOIN Categoria c ON d.IDCategoria = c.IDCategoria
            JOIN Marca m ON d.IDMarca = m.IDMarca
            JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
            JOIN Centro ct ON d.IDCentro = ct.IDCentro
            ORDER BY d.IDDispositivo DESC
            LIMIT 5
        """)

        # Movimientos recientes
        movimientos_recientes = db.query_all("""
            SELECT m.IDMovimiento, m.Tipo, m.Fecha, s.IDSolicitud, s.Estado as EstadoSolicitud
            FROM Movimiento m
            JOIN Solicitud s ON m.IDSolicitud = s.IDSolicitud
            ORDER BY m.IDMovimiento DESC
            LIMIT 5
        """)

        # Métricas ODS (OBJ-04 / INI-04 / RA-04): Impacto ambiental y social usando PesoKg real cuando existe
        try:
            ods_rows = db.query_all("""
                SELECT
                    c.NombreCategoria as categoria,
                    cd.NombreCondicion as condicion,
                    COUNT(d.IDDispositivo) as cantidad,
                    SUM(CASE WHEN d.PesoKg IS NOT NULL AND d.PesoKg > 0 THEN d.PesoKg ELSE 0 END) as peso_real,
                    SUM(CASE WHEN d.PesoKg IS NULL OR d.PesoKg <= 0 THEN 1 ELSE 0 END) as sin_peso
                FROM Dispositivo d
                JOIN Categoria c ON d.IDCategoria = c.IDCategoria
                JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
                GROUP BY c.NombreCategoria, cd.NombreCondicion
            """)
        except Exception:
            ods_rows = db.query_all("""
                SELECT c.NombreCategoria as categoria, cd.NombreCondicion as condicion, COUNT(d.IDDispositivo) as cantidad
                FROM Dispositivo d
                JOIN Categoria c ON d.IDCategoria = c.IDCategoria
                JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
                GROUP BY c.NombreCategoria, cd.NombreCondicion
            """)

        equipos_donacion_reuso = 0
        equipos_reparables = 0
        equipos_reciclaje = 0
        kg_reutilizados = 0.0
        kg_reciclados = 0.0

        for row in ods_rows:
            qty = int(row["cantidad"] or 0)
            cond_l = (row["condicion"] or "").lower()
            unit_kg = _estimate_weight_kg(row["categoria"])
            peso_real = float(row.get("peso_real") or 0.0)
            sin_peso = int(row.get("sin_peso") if row.get("sin_peso") is not None else qty)
            total_kg = peso_real + (sin_peso * unit_kg)

            if any(k in cond_l for k in ("funcional", "reúso", "reuso", "donac", "operativo")):
                equipos_donacion_reuso += qty
                kg_reutilizados += total_kg
            elif any(k in cond_l for k in ("reacondicion", "reparable", "falla menor")):
                equipos_reparables += qty
                kg_reutilizados += total_kg
            else:
                equipos_reciclaje += qty
                kg_reciclados += total_kg

        kg_gestionados_total = round(kg_reutilizados + kg_reciclados, 1)
        kg_reutilizados = round(kg_reutilizados, 1)
        kg_reciclados = round(kg_reciclados, 1)
        # Factores promedio ONU/UIT: ~4.2 kg CO2e/kg reutilizado, ~1.8 kg CO2e/kg reciclado
        co2_evitado_kg = round((kg_reutilizados * 4.2) + (kg_reciclados * 1.8), 1)
        recuperados = equipos_donacion_reuso + equipos_reparables + equipos_reciclaje
        tasa_recuperacion_pct = round((recuperados / total_dispositivos) * 100, 1) if total_dispositivos > 0 else 0.0

        indicadores_db = db.query_all("""
            SELECT IDIndicador, Nombre, Tipo, Valor
            FROM Indicador
            ORDER BY IDIndicador DESC
            LIMIT 6
        """)

        payload = {
            "kpis": {
                "totalDispositivos": total_dispositivos,
                "totalSolicitudes": total_solicitudes,
                "totalCentros": total_centros,
                "totalAlertasActivas": total_alertas_activas,
                "totalEvaluaciones": total_evaluaciones,
                "totalLotes": total_lotes,
                "flujoMaximoSimulado": flujo_simulado["maxFlujo"] if flujo_simulado and flujo_simulado["maxFlujo"] else 0,
                "costoMinimoTotal": flujo_simulado["costoTotal"] if flujo_simulado and flujo_simulado["costoTotal"] else 0
            },
            "ods": {
                "kgGestionadosTotal": kg_gestionados_total,
                "kgReciclados": kg_reciclados,
                "kgReutilizados": kg_reutilizados,
                "equiposDonacionReuso": equipos_donacion_reuso,
                "equiposReparables": equipos_reparables,
                "equiposReciclaje": equipos_reciclaje,
                "co2EvitadoKg": co2_evitado_kg,
                "tasaRecuperacionCircularPct": tasa_recuperacion_pct,
                "indicadores": indicadores_db,
            },
            "charts": {
                "porCategoria": por_categoria,
                "porCondicion": por_condicion,
                "porCentro": por_centro,
                "solicitudesPorEstado": solicitudes_por_estado
            },
            "recent": {
                "dispositivos": dispositivos_recientes,
                "movimientos": movimientos_recientes
            }
        }
        cache_set("dashboard:stats", payload, ttl_seconds=25)
        latency_ms = round((time.perf_counter() - t0) * 1000, 1)
        return {
            "success": True,
            "cache": "MISS (Base de Datos Central)",
            "latency_ms": latency_ms,
            "kpi_target_ms": 2000,
            "data": payload
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

