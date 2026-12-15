from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel
from typing import Optional
from datetime import date
import uuid
from db import database as db

router = APIRouter(prefix="/solicitudes", tags=["Solicitudes"])

_CANONICAL_ESTADOS = {
    "pendiente": "Pendiente",
    "en proceso": "En Recolección",
    "en recoleccion": "En Recolección",
    "en recolección": "En Recolección",
    "recepcionada": "Recepcionada",
    "completada": "Completada",
    "cancelada": "Cancelada",
}


def _canonical_estado(val: Optional[str]) -> Optional[str]:
    if val is None:
        return None
    cleaned = val.strip()
    if not cleaned:
        return None
    return _CANONICAL_ESTADOS.get(cleaned.lower(), cleaned.capitalize())

class SolicitudCreate(BaseModel):
    IDUsuario: Optional[int] = 1
    IDCentro: int
    IDDispositivo: Optional[int] = None
    Estado: Optional[str] = "Pendiente"
    CrearRecoleccion: Optional[bool] = False
    FechaProgramada: Optional[str] = None
    DireccionRecoleccion: Optional[str] = None
    NombreTransportista: Optional[str] = None
    Observaciones: Optional[str] = None

class SolicitudUpdate(BaseModel):
    Estado: Optional[str] = None
    IDCentro: Optional[int] = None
    IDDispositivo: Optional[int] = None

@router.get("")
@router.get("/")
def get_solicitudes(estado: Optional[str] = None):
    try:
        sql = """
            SELECT 
                s.IDSolicitud,
                s.UUID,
                s.FechaCreacion,
                s.Estado,
                s.IDUsuario,
                u.Nombre as NombreUsuario,
                u.Correo as CorreoUsuario,
                s.IDCentro,
                c.Nombre as NombreCentro,
                c.Direccion as DireccionCentro,
                s.IDDispositivo,
                d.UUID as DispositivoUUID,
                d.NumeroSerie as DispositivoSerie,
                d.Clasificacion as DispositivoClasificacion,
                d.PesoKg as DispositivoPesoKg,
                d.ImagenURL as DispositivoImagen,
                m_brand.NombreMarca as DispositivoMarca,
                cat.NombreCategoria as DispositivoCategoria,
                cond.NombreCondicion as DispositivoCondicion,
                lote.CodigoLote as DispositivoLote,
                (SELECT COUNT(*) FROM Movimiento m WHERE m.IDSolicitud = s.IDSolicitud) as TotalMovimientos
            FROM Solicitud s
            JOIN Usuario u ON s.IDUsuario = u.IDUsuario
            JOIN Centro c ON s.IDCentro = c.IDCentro
            LEFT JOIN Dispositivo d ON s.IDDispositivo = d.IDDispositivo
            LEFT JOIN Marca m_brand ON d.IDMarca = m_brand.IDMarca
            LEFT JOIN Categoria cat ON d.IDCategoria = cat.IDCategoria
            LEFT JOIN Condicion cond ON d.IDCondicion = cond.IDCondicion
            LEFT JOIN Lote lote ON d.IDLote = lote.IDLote
            WHERE 1=1
        """
        params = []
        if estado:
            canon = _canonical_estado(estado)
            if canon == "En Recolección":
                sql += " AND LOWER(s.Estado) IN ('en recolección', 'en recoleccion', 'en proceso')"
            else:
                sql += " AND LOWER(s.Estado) = LOWER(?)"
                params.append(canon or estado)
        sql += " ORDER BY s.IDSolicitud DESC"

        solicitudes = db.query_all(sql, tuple(params))
        return {"success": True, "count": len(solicitudes), "data": solicitudes}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/{id}")
def get_solicitud_by_id(id: str):
    try:
        solicitud = db.query_one("""
            SELECT 
                s.*,
                u.Nombre as NombreUsuario,
                u.Correo as CorreoUsuario,
                c.Nombre as NombreCentro,
                c.Direccion as DireccionCentro,
                d.UUID as DispositivoUUID,
                d.NumeroSerie as DispositivoSerie,
                d.Clasificacion as DispositivoClasificacion,
                d.PesoKg as DispositivoPesoKg,
                d.ImagenURL as DispositivoImagen,
                m_brand.NombreMarca as DispositivoMarca,
                cat.NombreCategoria as DispositivoCategoria,
                cond.NombreCondicion as DispositivoCondicion,
                lote.CodigoLote as DispositivoLote
            FROM Solicitud s
            JOIN Usuario u ON s.IDUsuario = u.IDUsuario
            JOIN Centro c ON s.IDCentro = c.IDCentro
            LEFT JOIN Dispositivo d ON s.IDDispositivo = d.IDDispositivo
            LEFT JOIN Marca m_brand ON d.IDMarca = m_brand.IDMarca
            LEFT JOIN Categoria cat ON d.IDCategoria = cat.IDCategoria
            LEFT JOIN Condicion cond ON d.IDCondicion = cond.IDCondicion
            LEFT JOIN Lote lote ON d.IDLote = lote.IDLote
            WHERE s.IDSolicitud = ? OR s.UUID = ?
        """, (int(id) if id.isdigit() else -1, id))

        if not solicitud:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Solicitud no encontrada"})

        real_id = solicitud["IDSolicitud"]
        movimientos = db.query_all("""
            SELECT 
                m.IDMovimiento,
                m.UUID,
                m.Fecha,
                m.Tipo,
                r.IDRecoleccion,
                r.FechaProgramada,
                r.FechaEfectiva,
                r.DireccionRecoleccion,
                r.NombreTransportista,
                r.Observaciones,
                rc.IDRecepcion,
                rc.FechaRecepcion
            FROM Movimiento m
            LEFT JOIN Recoleccion r ON m.IDMovimiento = r.IDMovimiento
            LEFT JOIN Recepcion rc ON m.IDMovimiento = rc.IDMovimiento
            WHERE m.IDSolicitud = ?
            ORDER BY m.IDMovimiento ASC
        """, (real_id,))

        solicitud["movimientos"] = movimientos
        return {"success": True, "data": solicitud}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_solicitud(item: SolicitudCreate):
    try:
        if not item.IDCentro:
            raise HTTPException(status_code=400, detail={"success": False, "message": "Debe especificar el Centro que atenderá la solicitud"})

        estado_inicial = _canonical_estado(item.Estado) or "Pendiente"
        sol_uuid = str(uuid.uuid4())
        disp_id = item.IDDispositivo if (item.IDDispositivo and item.IDDispositivo > 0) else None
        new_solicitud_id = db.execute(
            """
            INSERT INTO Solicitud (UUID, IDUsuario, IDCentro, IDDispositivo, Estado)
            VALUES (?, ?, ?, ?, ?)
            """,
            (sol_uuid, item.IDUsuario or 1, item.IDCentro, disp_id, estado_inicial)
        )

        if disp_id:
            try:
                db.execute(
                    "INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)",
                    (disp_id, f"Solicitud de Retiro #{new_solicitud_id} ({estado_inicial})")
                )
            except Exception:
                pass

        if item.CrearRecoleccion and item.DireccionRecoleccion and item.NombreTransportista:
            mov_uuid = str(uuid.uuid4())
            new_mov_id = db.execute(
                "INSERT INTO Movimiento (UUID, IDSolicitud, Tipo) VALUES (?, ?, 'Recolección')",
                (mov_uuid, new_solicitud_id)
            )

            fecha_prog = item.FechaProgramada or date.today().isoformat()
            db.execute(
                """
                INSERT INTO Recoleccion (IDMovimiento, FechaProgramada, DireccionRecoleccion, NombreTransportista, Observaciones)
                VALUES (?, ?, ?, ?, ?)
                """,
                (new_mov_id, fecha_prog, item.DireccionRecoleccion, item.NombreTransportista, item.Observaciones or "")
            )

            db.execute("UPDATE Solicitud SET Estado = 'En Recolección' WHERE IDSolicitud = ?", (new_solicitud_id,))

        db.log_audit(item.IDUsuario or 1, "Solicitud", "INSERT", f"Nueva solicitud de recolección #{new_solicitud_id} (UUID: {sol_uuid})")

        created = db.query_one("SELECT * FROM Solicitud WHERE IDSolicitud = ?", (new_solicitud_id,))
        return {"success": True, "message": "Solicitud creada con éxito", "UUID": sol_uuid, "data": created}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.put("/{id}")
def update_solicitud(id: int, item: SolicitudUpdate):
    try:
        current = db.query_one("SELECT * FROM Solicitud WHERE IDSolicitud = ?", (id,))
        if not current:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Solicitud no encontrada"})

        estado_canon = _canonical_estado(item.Estado)
        new_disp_id = item.IDDispositivo if (item.IDDispositivo is not None and item.IDDispositivo > 0) else None

        db.execute(
            """
            UPDATE Solicitud SET
                Estado = COALESCE(?, Estado),
                IDCentro = COALESCE(?, IDCentro),
                IDDispositivo = COALESCE(?, IDDispositivo)
            WHERE IDSolicitud = ?
            """,
            (estado_canon, item.IDCentro, new_disp_id, id)
        )

        effective_disp_id = new_disp_id or current.get("IDDispositivo")
        effective_centro_id = item.IDCentro or current.get("IDCentro")

        # Si avanza manualmente a En Recolección y no tiene movimiento de recolección, registrarlo
        if estado_canon == "En Recolección":
            has_rec = db.query_one(
                "SELECT IDMovimiento FROM Movimiento WHERE IDSolicitud = ? AND LOWER(Tipo) IN ('recolección', 'recoleccion')",
                (id,)
            )
            if not has_rec:
                mov_id = db.execute(
                    "INSERT INTO Movimiento (UUID, IDSolicitud, Tipo) VALUES (?, ?, 'Recolección')",
                    (str(uuid.uuid4()), id)
                )
                db.execute(
                    "INSERT INTO Recoleccion (IDMovimiento, FechaProgramada, DireccionRecoleccion, NombreTransportista, Observaciones) VALUES (?, ?, ?, ?, ?)",
                    (mov_id, date.today().isoformat(), "Retiro programado Quito", "EcoLogística UIDE", "Avance manual de recolección")
                )

        # Si avanza manualmente a Recepcionada y no tiene ese movimiento, registrarlo
        if estado_canon == "Recepcionada":
            has_recep = db.query_one(
                "SELECT IDMovimiento FROM Movimiento WHERE IDSolicitud = ? AND LOWER(Tipo) IN ('recepción', 'recepcion')",
                (id,)
            )
            if not has_recep:
                mov_id = db.execute(
                    "INSERT INTO Movimiento (UUID, IDSolicitud, Tipo) VALUES (?, ?, 'Recepción')",
                    (str(uuid.uuid4()), id)
                )
                db.execute("INSERT INTO Recepcion (IDMovimiento) VALUES (?)", (mov_id,))

        # Sincronizar trazabilidad en el Dispositivo vinculado
        if effective_disp_id and estado_canon:
            try:
                db.execute(
                    "INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)",
                    (effective_disp_id, f"Logística #{id}: {estado_canon}")
                )
                if estado_canon in ("Recepcionada", "Completada") and effective_centro_id:
                    db.execute(
                        "UPDATE Dispositivo SET IDCentro = ? WHERE IDDispositivo = ?",
                        (effective_centro_id, effective_disp_id)
                    )
            except Exception:
                pass

        db.log_audit(1, "Solicitud", "UPDATE", f"Actualización de Solicitud #{id}: Estado -> {estado_canon or current['Estado']}")

        if estado_canon == "Completada":
            try:
                from services.sns_service import publish_raee_event
                publish_raee_event(
                    subject=f"SOLICITUD RAEE COMPLETADA: #{id}",
                    message=f"La solicitud de recoleccion #{id} ha sido marcada como COMPLETADA en EcoRAEE Cloud.",
                    event_type="SOLICITUD_COMPLETADA",
                    metadata={"IDSolicitud": id, "Estado": "Completada"}
                )
            except Exception:
                pass

        updated = db.query_one("SELECT * FROM Solicitud WHERE IDSolicitud = ?", (id,))
        return {"success": True, "message": f"Solicitud actualizada a {estado_canon or current['Estado']}", "data": updated}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.delete("/{id}")
def delete_solicitud(id: int):
    try:
        existing = db.query_one("SELECT IDSolicitud FROM Solicitud WHERE IDSolicitud = ?", (id,))
        if not existing:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Solicitud no encontrada"})

        db.execute("DELETE FROM Solicitud WHERE IDSolicitud = ?", (id,))
        db.log_audit(1, "Solicitud", "DELETE", f"Eliminada Solicitud #{id}")
        return {"success": True, "message": "Solicitud eliminada"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

