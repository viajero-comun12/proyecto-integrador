from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel
from typing import Optional
try:
    from db import database as db
    from services.dijkstra_service import DijkstraRouteOptimizer
except ImportError:
    from backend.db import database as db
    from backend.services.dijkstra_service import DijkstraRouteOptimizer

router = APIRouter(prefix="/red", tags=["Red y Flujo"])

class DijkstraRequest(BaseModel):
    origen_id: int
    destino_id: int
    escenario_id: Optional[int] = None
    criterio: Optional[str] = "distancia"
    modo_seguridad: Optional[bool] = True

class EscenarioCreate(BaseModel):
    NombreEscenario: str
    IDUsuario: Optional[int] = 1

class AristaCreate(BaseModel):
    IDEscenario: int
    IDNodo: int
    IDNodoDestino: int
    CapacidadFlujo: Optional[float] = 1500.0
    DistanciaKM: Optional[float] = 15.0
    CostoUnitario: Optional[float] = 2.5

class AristaUpdate(BaseModel):
    CapacidadFlujo: Optional[float] = None
    DistanciaKM: Optional[float] = None
    CostoUnitario: Optional[float] = None

class NodoUpdate(BaseModel):
    TipoNodo: str

@router.get("/escenarios")
def get_escenarios():
    try:
        escenarios = db.query_all("""
            SELECT 
                e.IDEscenario,
                e.NombreEscenario,
                e.FechaSimulacion,
                e.IDUsuario,
                u.Nombre as Creador,
                rf.IDResultado,
                rf.FlujoMax,
                rf.CostoMinTotal
            FROM EscenarioRed e
            JOIN Usuario u ON e.IDUsuario = u.IDUsuario
            LEFT JOIN ResultadoFlujo rf ON e.IDEscenario = rf.IDEscenario
            ORDER BY e.IDEscenario DESC
        """)

        data = []
        for esc in escenarios:
            esc_copy = dict(esc)
            aristas = db.query_all("""
                SELECT 
                    a.IDArista,
                    a.CapacidadFlujo,
                    COALESCE(a.DistanciaKM, 15.0) as DistanciaKM,
                    COALESCE(a.CostoUnitario, 2.5) as CostoUnitario,
                    n1.IDNodo as OrigNodoID,
                    n1.TipoNodo as OrigTipo,
                    c1.Nombre as CentroOrigen,
                    n2.IDNodo as DestNodoID,
                    n2.TipoNodo as DestTipo,
                    c2.Nombre as CentroDestino
                FROM Arista a
                JOIN Nodo n1 ON a.IDNodo = n1.IDNodo
                JOIN Centro c1 ON n1.IDCentro = c1.IDCentro
                JOIN Nodo n2 ON a.IDNodoDestino = n2.IDNodo
                JOIN Centro c2 ON n2.IDCentro = c2.IDCentro
                WHERE a.IDEscenario = ?
                ORDER BY a.IDArista ASC
            """, (esc["IDEscenario"],))
            esc_copy["aristas"] = aristas
            data.append(esc_copy)

        return {"success": True, "data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/nodos")
def get_nodos():
    try:
        try:
            db.execute("""
                INSERT INTO Nodo (TipoNodo, IDCentro)
                SELECT CASE WHEN c.IDDestino IS NOT NULL THEN 'Destino' ELSE 'Intermedio' END, c.IDCentro
                FROM Centro c
                WHERE NOT EXISTS (SELECT 1 FROM Nodo n WHERE n.IDCentro = c.IDCentro)
            """)
        except Exception:
            pass
        nodos = db.query_all("""
            SELECT
                n.IDNodo,
                n.TipoNodo,
                n.IDCentro,
                c.Nombre as CentroNombre,
                c.Direccion,
                COALESCE(c.Latitud, u.Latitud) as Latitud,
                COALESCE(c.Longitud, u.Longitud) as Longitud
            FROM Nodo n
            JOIN Centro c ON n.IDCentro = c.IDCentro
            LEFT JOIN Ubicacion u ON c.IDUbicacion = u.IDUbicacion
            ORDER BY n.IDNodo ASC
        """)
        return {"success": True, "data": nodos}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/escenarios", status_code=status.HTTP_201_CREATED)
def create_escenario(item: EscenarioCreate):
    try:
        if not item.NombreEscenario.strip():
            raise HTTPException(status_code=400, detail={"success": False, "message": "Nombre del escenario requerido"})

        new_id = db.execute(
            "INSERT INTO EscenarioRed (NombreEscenario, IDUsuario) VALUES (?, ?)",
            (item.NombreEscenario.strip(), item.IDUsuario or 1)
        )

        db.log_audit(item.IDUsuario or 1, "EscenarioRed", "INSERT", f"Nuevo escenario de red: {item.NombreEscenario}")
        return {"success": True, "message": "Escenario creado", "IDEscenario": new_id}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/aristas", status_code=status.HTTP_201_CREATED)
def create_arista(item: AristaCreate):
    try:
        if not item.IDEscenario or not item.IDNodo or not item.IDNodoDestino or item.CapacidadFlujo is None:
            raise HTTPException(
                status_code=400,
                detail={"success": False, "message": "IDEscenario, IDNodo, IDNodoDestino y CapacidadFlujo son requeridos"}
            )

        new_id = db.execute(
            """
            INSERT INTO Arista (IDEscenario, IDNodo, IDNodoDestino, CapacidadFlujo, DistanciaKM, CostoUnitario)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                item.IDEscenario,
                item.IDNodo,
                item.IDNodoDestino,
                float(item.CapacidadFlujo or 1500.0),
                float(item.DistanciaKM or 15.0),
                float(item.CostoUnitario or 2.5),
            )
        )
        return {"success": True, "message": "Ruta agregada al escenario", "IDArista": new_id}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})


@router.put("/aristas/{id}")
def update_arista(id: int, item: AristaUpdate):
    current = db.query_one("SELECT * FROM Arista WHERE IDArista = ?", (id,))
    if not current:
        raise HTTPException(status_code=404, detail={"success": False, "message": "Arista no encontrada"})
    db.execute(
        """
        UPDATE Arista SET
            CapacidadFlujo = COALESCE(?, CapacidadFlujo),
            DistanciaKM = COALESCE(?, DistanciaKM),
            CostoUnitario = COALESCE(?, CostoUnitario)
        WHERE IDArista = ?
        """,
        (item.CapacidadFlujo, item.DistanciaKM, item.CostoUnitario, id),
    )
    db.log_audit(1, "Arista", "UPDATE", f"Arista #{id} actualizada")
    return {"success": True, "message": "Arista actualizada"}


@router.delete("/aristas/{id}")
def delete_arista(id: int):
    db.execute("DELETE FROM Arista WHERE IDArista = ?", (id,))
    db.log_audit(1, "Arista", "DELETE", f"Arista #{id} eliminada")
    return {"success": True, "message": "Arista eliminada"}


@router.put("/nodos/{id}")
def update_nodo(id: int, item: NodoUpdate):
    db.execute("UPDATE Nodo SET TipoNodo = ? WHERE IDNodo = ?", (item.TipoNodo.strip(), id))
    db.log_audit(1, "Nodo", "UPDATE", f"Nodo #{id} actualizado a {item.TipoNodo}")
    return {"success": True, "message": "Nodo actualizado"}


@router.post("/calibrar-pesos")
def calibrar_pesos():
    presets = [
        (1, 12.0, 1.60),
        (2, 14.0, 1.80),
        (3, 35.0, 5.50),
        (4, 18.0, 6.20),
        (5, 20.0, 5.80),
        (6, 28.0, 1.90),
    ]
    for aid, dist, cost in presets:
        db.execute("UPDATE Arista SET DistanciaKM = ?, CostoUnitario = ? WHERE IDArista = ?", (dist, cost, aid))
    db.log_audit(1, "Arista", "UPDATE", "Pesos de red calibrados (Distancia vs Costo)")
    return {"success": True, "message": "Pesos de red calibrados con tarifas diferenciadas"}

@router.post("/simular/{id}")
def simular_flujo(id: int):
    try:
        escenario = db.query_one("SELECT * FROM EscenarioRed WHERE IDEscenario = ?", (id,))
        if not escenario:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Escenario no encontrado"})

        import math
        aristas = db.query_all(
            "SELECT COALESCE(CapacidadFlujo, 0) as CapacidadFlujo, COALESCE(DistanciaKM, 15.0) as DistanciaKM, COALESCE(CostoUnitario, 2.5) as CostoUnitario FROM Arista WHERE IDEscenario = ?",
            (id,)
        )

        factor_util = 0.72
        cap_camion = 1500.0
        flujo_max = 0.0
        costo_min = 0.0
        total_viajes = 0
        total_dist_km = 0.0

        if aristas:
            for a in aristas:
                cap = float(a.get("CapacidadFlujo") or 1500.0)
                dist = float(a.get("DistanciaKM") or 15.0)
                cu = float(a.get("CostoUnitario") or 2.5)
                flujo_arista = cap * factor_util
                viajes_arista = max(1, math.ceil(flujo_arista / cap_camion))
                flujo_max += flujo_arista
                costo_min += viajes_arista * (dist * cu)
                total_viajes += viajes_arista
                total_dist_km += dist
            flujo_max = round(flujo_max, 2)
            costo_min = round(costo_min, 2)
            total_dist_km = round(total_dist_km, 2)
        else:
            flujo_max = 2500.0
            total_viajes = 2
            total_dist_km = 15.0
            costo_min = 75.0

        existing = db.query_one("SELECT IDResultado FROM ResultadoFlujo WHERE IDEscenario = ?", (id,))
        if existing:
            db.execute(
                "UPDATE ResultadoFlujo SET FlujoMax = ?, CostoMinTotal = ? WHERE IDEscenario = ?",
                (flujo_max, costo_min, id)
            )
        else:
            db.execute(
                "INSERT INTO ResultadoFlujo (IDEscenario, FlujoMax, CostoMinTotal) VALUES (?, ?, ?)",
                (id, flujo_max, costo_min)
            )

        db.execute("UPDATE EscenarioRed SET FechaSimulacion = datetime('now', 'localtime') WHERE IDEscenario = ?", (id,))
        db.log_audit(1, "ResultadoFlujo", "UPDATE", f"Simulación de flujo ejecutada para Escenario #{id}: FlujoMax={flujo_max} kg, CostoMin=${costo_min} USD ({total_viajes} viajes)")

        result = db.query_one("SELECT * FROM ResultadoFlujo WHERE IDEscenario = ?", (id,)) or {}
        result["desglose"] = {
            "num_aristas": len(aristas),
            "distancia_total_km": total_dist_km,
            "viajes_estimados": total_viajes,
            "capacidad_camion_kg": cap_camion,
            "factor_utilizacion": factor_util,
            "formula": "Σ [ ceil((Capacidad × 0.72) / 1500 kg) × (DistanciaKM × CostoUnitario $/km) ]",
        }
        return {
            "success": True,
            "message": f"Simulación ejecutada: {flujo_max:.0f} kg en {total_viajes} viajes (${costo_min:.2f} USD)",
            "data": result
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/dijkstra")
def get_dijkstra_ruta(
    origen: int = Query(..., description="ID del nodo origen"),
    destino: int = Query(..., description="ID del nodo destino"),
    escenario: Optional[int] = Query(None, description="ID del escenario de red (opcional)"),
    criterio: Optional[str] = Query("distancia", description="Criterio de optimización: distancia o costo"),
    modo_seguridad: Optional[bool] = Query(True, description="Oculta paradas intermedias por privacidad y seguridad")
):
    """
    Calcula el camino óptimo entre dos nodos logísticos utilizando el algoritmo de Dijkstra.
    Por defecto activa el filtro de privacidad, exponiendo exclusivamente el Origen y Destino.
    """
    res = DijkstraRouteOptimizer.calcular_ruta_optima(
        origen_id=origen,
        destino_id=destino,
        escenario_id=escenario,
        criterio=criterio,
        modo_seguridad=modo_seguridad
    )
    if not res.get("success"):
        raise HTTPException(status_code=400, detail=res)
    return res

@router.post("/dijkstra/calcular")
def post_dijkstra_ruta(req: DijkstraRequest):
    """
    Calcula y optimiza la ruta de transporte RAEE mediante el algoritmo de Dijkstra.
    """
    res = DijkstraRouteOptimizer.calcular_ruta_optima(
        origen_id=req.origen_id,
        destino_id=req.destino_id,
        escenario_id=req.escenario_id,
        criterio=req.criterio or "distancia",
        modo_seguridad=req.modo_seguridad if req.modo_seguridad is not None else True
    )
    if not res.get("success"):
        raise HTTPException(status_code=400, detail=res)
    return res


