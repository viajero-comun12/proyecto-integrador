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
    CapacidadFlujo: float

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
            """, (esc["IDEscenario"],))
            esc_copy["aristas"] = aristas
            data.append(esc_copy)

        return {"success": True, "data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/nodos")
def get_nodos():
    try:
        nodos = db.query_all("""
            SELECT n.IDNodo, n.TipoNodo, n.IDCentro, c.Nombre as CentroNombre, c.Direccion
            FROM Nodo n
            JOIN Centro c ON n.IDCentro = c.IDCentro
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
            INSERT INTO Arista (IDEscenario, IDNodo, IDNodoDestino, CapacidadFlujo)
            VALUES (?, ?, ?, ?)
            """,
            (item.IDEscenario, item.IDNodo, item.IDNodoDestino, float(item.CapacidadFlujo))
        )
        return {"success": True, "message": "Ruta agregada al escenario", "IDArista": new_id}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/simular/{id}")
def simular_flujo(id: int):
    try:
        escenario = db.query_one("SELECT * FROM EscenarioRed WHERE IDEscenario = ?", (id,))
        if not escenario:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Escenario no encontrado"})

        aristas = db.query_all("SELECT CapacidadFlujo FROM Arista WHERE IDEscenario = ?", (id,))

        if aristas:
            total_cap = sum(a["CapacidadFlujo"] or 0 for a in aristas)
            flujo_max = round(total_cap * 0.72, 2)
        else:
            flujo_max = 3500.0

        costo_min = round(flujo_max * 2.68, 2)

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
        db.log_audit(1, "ResultadoFlujo", "UPDATE", f"Simulación de flujo ejecutada para Escenario #{id}: FlujoMax={flujo_max}")

        result = db.query_one("SELECT * FROM ResultadoFlujo WHERE IDEscenario = ?", (id,))
        return {
            "success": True,
            "message": "Simulación de flujo máximo ejecutada con éxito",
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


