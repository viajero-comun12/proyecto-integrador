from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from typing import Optional
from db import database as db
from services.sns_service import publish_raee_event

router = APIRouter(prefix="/inventario", tags=["Inventario"])

class InventarioCreate(BaseModel):
    IDCentro: int
    IDDispositivo: Optional[int] = None
    Estante_Pasillo: str

class AlertaCreate(BaseModel):
    IDInventario: Optional[int] = None
    Nombre: str
    Tipo: str

class IndicadorCreate(BaseModel):
    IDInventario: Optional[int] = None
    Nombre: str
    Tipo: str
    Valor: Optional[float] = 0.0

@router.get("")
@router.get("/")
def get_inventario():
    try:
        items = db.query_all("""
            SELECT 
                i.IDInventario,
                i.Estante_Pasillo,
                i.FechaIngreso,
                i.IDCentro,
                c.Nombre as NombreCentro,
                i.IDDispositivo,
                d.NumeroSerie,
                d.Clasificacion,
                cat.NombreCategoria,
                m.NombreMarca,
                cd.NombreCondicion,
                (SELECT COUNT(*) FROM Alerta a WHERE a.IDInventario = i.IDInventario AND a.Activa = 1) as AlertasActivas
            FROM Inventario i
            JOIN Centro c ON i.IDCentro = c.IDCentro
            LEFT JOIN Dispositivo d ON i.IDDispositivo = d.IDDispositivo
            LEFT JOIN Categoria cat ON d.IDCategoria = cat.IDCategoria
            LEFT JOIN Marca m ON d.IDMarca = m.IDMarca
            LEFT JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
            ORDER BY i.IDInventario DESC
        """)
        return {"success": True, "count": len(items), "data": items}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_inventario(item: InventarioCreate):
    try:
        if not item.IDCentro or not item.Estante_Pasillo.strip():
            raise HTTPException(status_code=400, detail={"success": False, "message": "IDCentro y Estante_Pasillo son obligatorios"})

        new_id = db.execute(
            """
            INSERT INTO Inventario (IDCentro, IDDispositivo, Estante_Pasillo)
            VALUES (?, ?, ?)
            """,
            (item.IDCentro, item.IDDispositivo, item.Estante_Pasillo.strip())
        )

        db.log_audit(1, "Inventario", "INSERT", f"Asignación de posición #{new_id} ({item.Estante_Pasillo})")
        created = db.query_one("SELECT * FROM Inventario WHERE IDInventario = ?", (new_id,))
        return {"success": True, "message": "Ubicación en inventario asignada", "data": created}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.delete("/{id}")
def delete_inventario(id: int):
    try:
        db.execute("DELETE FROM Inventario WHERE IDInventario = ?", (id,))
        db.log_audit(1, "Inventario", "DELETE", f"Liberada posición de inventario #{id}")
        return {"success": True, "message": "Posición de inventario liberada"}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/alertas")
def get_alertas():
    try:
        alertas = db.query_all("""
            SELECT 
                a.IDAlerta,
                a.Nombre,
                a.Tipo,
                a.FechaCreacion,
                a.Activa,
                i.Estante_Pasillo,
                c.Nombre as CentroNombre
            FROM Alerta a
            LEFT JOIN Inventario i ON a.IDInventario = i.IDInventario
            LEFT JOIN Centro c ON i.IDCentro = c.IDCentro
            ORDER BY a.Activa DESC, a.IDAlerta DESC
        """)
        return {"success": True, "count": len(alertas), "data": alertas}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/alertas", status_code=status.HTTP_201_CREATED)
def create_alerta(item: AlertaCreate):
    try:
        if not item.Nombre.strip() or not item.Tipo.strip():
            raise HTTPException(status_code=400, detail={"success": False, "message": "Nombre y Tipo de alerta son obligatorios"})

        new_id = db.execute(
            """
            INSERT INTO Alerta (IDInventario, Nombre, Tipo, Activa)
            VALUES (?, ?, ?, 1)
            """,
            (item.IDInventario, item.Nombre.strip(), item.Tipo.strip())
        )

        db.log_audit(1, "Alerta", "INSERT", f"Alerta generada: {item.Nombre} ({item.Tipo})")

        sns_result = publish_raee_event(
            subject=f"ALERTA AMBIENTAL RAEE: {item.Nombre}",
            message=f"Se ha disparado una alerta de tipo '{item.Tipo}': {item.Nombre}. Requiere revisión en almacén.",
            event_type="ALERTA_GENERADA",
            metadata={"IDAlerta": new_id, "Tipo": item.Tipo}
        )
        return {
            "success": True,
            "message": "Alerta registrada en base de datos",
            "IDAlerta": new_id,
            "sns": sns_result
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.put("/alertas/{id}/toggle")
def toggle_alerta(id: int):
    try:
        current = db.query_one("SELECT IDAlerta, Nombre, Tipo, Activa FROM Alerta WHERE IDAlerta = ?", (id,))
        if not current:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Alerta no encontrada"})

        nuevo_estado = 0 if current["Activa"] else 1
        db.execute("UPDATE Alerta SET Activa = ? WHERE IDAlerta = ?", (nuevo_estado, id))
        estado_msg = "reactivada" if nuevo_estado else "resuelta"

        db.log_audit(1, "Alerta", "UPDATE", f"Alerta #{id} ({current['Nombre']}) marcada como {estado_msg}")

        if nuevo_estado == 0:
            sns_result = publish_raee_event(
                subject=f"ALERTA RESUELTA RAEE: {current['Nombre']}",
                message=(
                    f"La alerta de tipo '{current['Tipo']}' titulada '{current['Nombre']}' (ID #{id}) "
                    f"ha sido atendida y marcada como RESUELTA en EcoRAEE Cloud. Condiciones normalizadas en almacen."
                ),
                event_type="ALERTA_RESUELTA",
                metadata={"IDAlerta": id, "Nombre": current["Nombre"], "Tipo": current["Tipo"], "Estado": "Resuelta"}
            )
        else:
            sns_result = publish_raee_event(
                subject=f"ALERTA REACTIVADA RAEE: {current['Nombre']}",
                message=(
                    f"La alerta '{current['Nombre']}' (ID #{id}, tipo '{current['Tipo']}') "
                    f"ha sido REACTIVADA y requiere atencion inmediata en almacen."
                ),
                event_type="ALERTA_REACTIVADA",
                metadata={"IDAlerta": id, "Nombre": current["Nombre"], "Tipo": current["Tipo"], "Estado": "Activa"}
            )

        return {"success": True, "message": f"Alerta {estado_msg}", "sns": sns_result}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/indicadores")
def get_indicadores():
    try:
        indicadores = db.query_all("""
            SELECT ind.IDIndicador, ind.Nombre, ind.Tipo, ind.Valor, i.Estante_Pasillo, c.Nombre as CentroNombre
            FROM Indicador ind
            LEFT JOIN Inventario i ON ind.IDInventario = i.IDInventario
            LEFT JOIN Centro c ON i.IDCentro = c.IDCentro
            ORDER BY ind.IDIndicador ASC
        """)
        return {"success": True, "count": len(indicadores), "data": indicadores}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/indicadores", status_code=status.HTTP_201_CREATED)
def create_indicador(item: IndicadorCreate):
    try:
        if not item.Nombre.strip() or not item.Tipo.strip():
            raise HTTPException(status_code=400, detail={"success": False, "message": "Nombre y Tipo de indicador requeridos"})

        db.execute(
            "INSERT INTO Indicador (IDInventario, Nombre, Tipo, Valor) VALUES (?, ?, ?, ?)",
            (item.IDInventario, item.Nombre.strip(), item.Tipo.strip(), float(item.Valor or 0.0))
        )
        return {"success": True, "message": "Indicador registrado con éxito"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

