from fastapi import APIRouter, HTTPException
from db import database as db
from services.cache_service import cache_get, cache_set

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/stats")
def get_stats():
    try:
        cached = cache_get("dashboard:stats")
        if cached is not None:
            return {"success": True, "cache": "HIT (ElastiCache Redis)", "data": cached}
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
        return {
            "success": True,
            "cache": "MISS (Base de Datos Central)",
            "data": payload
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

