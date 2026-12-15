from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from typing import Optional
from db import database as db

router = APIRouter(prefix="/centros", tags=["Centros"])

class CentroCreate(BaseModel):
    Nombre: str
    Direccion: str
    IDTipoCentro: int
    IDUbicacion: int
    IDCapacidad: int
    IDDestino: Optional[int] = None

class CentroUpdate(BaseModel):
    Nombre: Optional[str] = None
    Direccion: Optional[str] = None
    IDTipoCentro: Optional[int] = None
    IDUbicacion: Optional[int] = None
    IDCapacidad: Optional[int] = None
    IDDestino: Optional[int] = None

@router.get("")
@router.get("/")
def get_centros():
    try:
        centros = db.query_all("""
            SELECT 
                c.IDCentro,
                c.Nombre,
                c.Direccion,
                c.IDTipoCentro,
                tc.Nombre as TipoCentro,
                c.IDUbicacion,
                u.Nombre as UbicacionNombre,
                u.Direccion as UbicacionDireccion,
                c.IDCapacidad,
                cap.Capacidad,
                cap.UnidadMedida,
                c.IDDestino,
                d.Nombre as DestinoNombre,
                d.TipoDestino,
                (SELECT COUNT(*) FROM Dispositivo disp WHERE disp.IDCentro = c.IDCentro) as TotalDispositivosAlmacenados
            FROM Centro c
            JOIN TipoCentro tc ON c.IDTipoCentro = tc.IDTipoCentro
            JOIN Ubicacion u ON c.IDUbicacion = u.IDUbicacion
            JOIN Capacidad cap ON c.IDCapacidad = cap.IDCapacidad
            LEFT JOIN Destino d ON c.IDDestino = d.IDDestino
            ORDER BY c.IDCentro ASC
        """)
        return {"success": True, "count": len(centros), "data": centros}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_centro(item: CentroCreate):
    try:
        if not item.Nombre.strip() or not item.Direccion.strip():
            raise HTTPException(
                status_code=400,
                detail={"success": False, "message": "Nombre, Dirección, Tipo de Centro, Ubicación y Capacidad son requeridos"}
            )

        new_id = db.execute(
            """
            INSERT INTO Centro (Nombre, Direccion, IDTipoCentro, IDUbicacion, IDCapacidad, IDDestino)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                item.Nombre.strip(),
                item.Direccion.strip(),
                item.IDTipoCentro,
                item.IDUbicacion,
                item.IDCapacidad,
                item.IDDestino
            )
        )

        # Crear automáticamente su Nodo asociado para simulaciones y Dijkstra
        try:
            existing_node = db.query_one("SELECT IDNodo FROM Nodo WHERE IDCentro = ?", (new_id,))
            if not existing_node:
                tipo_nodo = "Destino" if item.IDDestino else ("Origen" if item.IDTipoCentro == 1 else "Intermedio")
                db.execute("INSERT INTO Nodo (TipoNodo, IDCentro) VALUES (?, ?)", (tipo_nodo, new_id))
        except Exception:
            pass

        db.log_audit(1, "Centro", "INSERT", f"Creación de Centro {item.Nombre} (ID {new_id})")
        created = db.query_one("SELECT * FROM Centro WHERE IDCentro = ?", (new_id,))
        return {"success": True, "message": "Centro creado exitosamente", "data": created}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.put("/{id}")
def update_centro(id: int, item: CentroUpdate):
    try:
        current = db.query_one("SELECT * FROM Centro WHERE IDCentro = ?", (id,))
        if not current:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Centro no encontrado"})

        db.execute(
            """
            UPDATE Centro SET
                Nombre = COALESCE(?, Nombre),
                Direccion = COALESCE(?, Direccion),
                IDTipoCentro = COALESCE(?, IDTipoCentro),
                IDUbicacion = COALESCE(?, IDUbicacion),
                IDCapacidad = COALESCE(?, IDCapacidad),
                IDDestino = ?
            WHERE IDCentro = ?
            """,
            (
                item.Nombre.strip() if item.Nombre else None,
                item.Direccion.strip() if item.Direccion else None,
                item.IDTipoCentro,
                item.IDUbicacion,
                item.IDCapacidad,
                item.IDDestino if item.IDDestino is not None else current["IDDestino"],
                id
            )
        )

        db.log_audit(1, "Centro", "UPDATE", f"Actualización de Centro #{id}")
        updated = db.query_one("SELECT * FROM Centro WHERE IDCentro = ?", (id,))
        return {"success": True, "message": "Centro actualizado", "data": updated}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.delete("/{id}")
def delete_centro(id: int):
    try:
        existing = db.query_one("SELECT Nombre FROM Centro WHERE IDCentro = ?", (id,))
        if not existing:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Centro no encontrado"})

        checks = [
            ("SELECT COUNT(*) as c FROM Dispositivo WHERE IDCentro = ?", "dispositivo(s) RAEE"),
            ("SELECT COUNT(*) as c FROM Solicitud WHERE IDCentro = ?", "solicitud(es) logística(s)"),
            ("SELECT COUNT(*) as c FROM Inventario WHERE IDCentro = ?", "ubicación(es) de inventario"),
            ("SELECT COUNT(*) as c FROM Nodo WHERE IDCentro = ?", "nodo(s) en la red logística"),
        ]
        blockers = []
        for sql_q, label in checks:
            row = db.query_one(sql_q, (id,))
            cnt = int(row["c"]) if row and row.get("c") else 0
            if cnt > 0:
                blockers.append(f"{cnt} {label}")

        if blockers:
            raise HTTPException(
                status_code=400,
                detail={
                    "success": False,
                    "message": f"No se puede eliminar \"{existing['Nombre']}\" porque tiene registros asociados: {', '.join(blockers)}. Elimine o reasigne primero esas dependencias."
                }
            )

        db.execute("DELETE FROM Centro WHERE IDCentro = ?", (id,))
        db.log_audit(1, "Centro", "DELETE", f"Eliminación de Centro {existing['Nombre']} (#{id})")
        return {"success": True, "message": "Centro eliminado correctamente"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

