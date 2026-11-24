from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from typing import Optional
from datetime import date
import uuid
from db import database as db

router = APIRouter(prefix="/movimientos", tags=["Movimientos"])

class RecoleccionCreate(BaseModel):
    IDSolicitud: int
    FechaProgramada: Optional[str] = None
    DireccionRecoleccion: str
    NombreTransportista: str
    Observaciones: Optional[str] = ""

class RecepcionCreate(BaseModel):
    IDSolicitud: int

@router.get("")
@router.get("/")
def get_movimientos():
    try:
        movimientos = db.query_all("""
            SELECT 
                m.IDMovimiento,
                m.UUID,
                m.IDSolicitud,
                m.Fecha,
                m.Tipo,
                s.Estado as EstadoSolicitud,
                c.Nombre as NombreCentro,
                r.IDRecoleccion,
                r.FechaProgramada,
                r.FechaEfectiva,
                r.DireccionRecoleccion,
                r.NombreTransportista,
                r.Observaciones,
                rc.IDRecepcion,
                rc.FechaRecepcion
            FROM Movimiento m
            JOIN Solicitud s ON m.IDSolicitud = s.IDSolicitud
            JOIN Centro c ON s.IDCentro = c.IDCentro
            LEFT JOIN Recoleccion r ON m.IDMovimiento = r.IDMovimiento
            LEFT JOIN Recepcion rc ON m.IDMovimiento = rc.IDMovimiento
            ORDER BY m.IDMovimiento DESC
        """)
        return {"success": True, "count": len(movimientos), "data": movimientos}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/recoleccion", status_code=status.HTTP_201_CREATED)
def registrar_recoleccion(item: RecoleccionCreate):
    try:
        if not item.IDSolicitud or not item.DireccionRecoleccion.strip() or not item.NombreTransportista.strip():
            raise HTTPException(
                status_code=400,
                detail={"success": False, "message": "IDSolicitud, Dirección de Recolección y Transportista son obligatorios"}
            )

        mov_uuid = str(uuid.uuid4())
        new_mov_id = db.execute(
            "INSERT INTO Movimiento (UUID, IDSolicitud, Tipo) VALUES (?, ?, 'Recolección')",
            (mov_uuid, item.IDSolicitud)
        )

        fecha_prog = item.FechaProgramada or date.today().isoformat()
        db.execute(
            """
            INSERT INTO Recoleccion (IDMovimiento, FechaProgramada, DireccionRecoleccion, NombreTransportista, Observaciones)
            VALUES (?, ?, ?, ?, ?)
            """,
            (new_mov_id, fecha_prog, item.DireccionRecoleccion.strip(), item.NombreTransportista.strip(), item.Observaciones or "")
        )

        db.execute("UPDATE Solicitud SET Estado = 'En Recolección' WHERE IDSolicitud = ?", (item.IDSolicitud,))
        db.log_audit(1, "Movimiento", "INSERT", f"Movimiento Recolección registrado para Solicitud #{item.IDSolicitud} (UUID: {mov_uuid})")

        return {"success": True, "message": "Movimiento de recolección programado", "IDMovimiento": new_mov_id, "UUID": mov_uuid}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/recepcion", status_code=status.HTTP_201_CREATED)
def registrar_recepcion(item: RecepcionCreate):
    try:
        if not item.IDSolicitud:
            raise HTTPException(status_code=400, detail={"success": False, "message": "IDSolicitud es obligatorio"})

        mov_uuid = str(uuid.uuid4())
        new_mov_id = db.execute(
            "INSERT INTO Movimiento (UUID, IDSolicitud, Tipo) VALUES (?, ?, 'Recepción')",
            (mov_uuid, item.IDSolicitud)
        )

        db.execute(
            """
            INSERT INTO Recepcion (IDMovimiento, FechaRecepcion)
            VALUES (?, datetime('now', 'localtime'))
            """,
            (new_mov_id,)
        )

        db.execute("UPDATE Solicitud SET Estado = 'Recepcionada' WHERE IDSolicitud = ?", (item.IDSolicitud,))
        db.log_audit(1, "Movimiento", "INSERT", f"Recepción confirmada en Centro para Solicitud #{item.IDSolicitud} (UUID: {mov_uuid})")

        return {"success": True, "message": "Recepción registrada en planta", "IDMovimiento": new_mov_id, "UUID": mov_uuid}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

