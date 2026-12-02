from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel
from typing import Optional
import uuid
from db import database as db
from services.sns_service import publish_raee_event

router = APIRouter(prefix="/dispositivos", tags=["Dispositivos"])

class DispositivoCreate(BaseModel):
    NumeroSerie: str
    Clasificacion: str
    IDCategoria: int
    IDMarca: int
    IDCondicion: int
    IDLote: int
    IDCentro: int
    IDUsuario: Optional[int] = 1
    IDTratamiento: Optional[int] = None
    IDResultado: Optional[int] = None
    EstadoInicial: Optional[str] = "Registrado"

class DispositivoUpdate(BaseModel):
    NumeroSerie: Optional[str] = None
    Clasificacion: Optional[str] = None
    IDCategoria: Optional[int] = None
    IDMarca: Optional[int] = None
    IDCondicion: Optional[int] = None
    IDLote: Optional[int] = None
    IDCentro: Optional[int] = None
    IDTratamiento: Optional[int] = None
    NuevoEstado: Optional[str] = None
    IDUsuario: Optional[int] = 1

class EstadoCreate(BaseModel):
    estado: str

@router.get("")
@router.get("/")
def get_dispositivos(
    search: Optional[str] = None,
    categoria: Optional[int] = None,
    condicion: Optional[int] = None,
    centro: Optional[int] = None,
    lote: Optional[int] = None
):
    try:
        sql = """
            SELECT 
                d.IDDispositivo,
                d.UUID,
                d.NumeroSerie,
                d.Clasificacion,
                d.IDCategoria,
                c.NombreCategoria,
                d.IDMarca,
                m.NombreMarca,
                d.IDCondicion,
                cd.NombreCondicion,
                d.IDLote,
                l.CodigoLote,
                d.IDCentro,
                ct.Nombre as NombreCentro,
                d.IDUsuario,
                u.Nombre as NombreUsuario,
                d.IDTratamiento,
                t.NombreTratamiento,
                d.FechaRegistro,
                (
                    SELECT e.Estado 
                    FROM Estado e 
                    WHERE e.IDDispositivo = d.IDDispositivo 
                    ORDER BY e.IDHistorial DESC 
                    LIMIT 1
                ) as UltimoEstado
            FROM Dispositivo d
            JOIN Categoria c ON d.IDCategoria = c.IDCategoria
            JOIN Marca m ON d.IDMarca = m.IDMarca
            JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
            JOIN Lote l ON d.IDLote = l.IDLote
            JOIN Centro ct ON d.IDCentro = ct.IDCentro
            JOIN Usuario u ON d.IDUsuario = u.IDUsuario
            LEFT JOIN Tratamiento t ON d.IDTratamiento = t.IDTratamiento
            WHERE 1=1
        """
        params = []
        if search:
            sql += " AND (d.NumeroSerie LIKE ? OR d.Clasificacion LIKE ?)"
            params.extend([f"%{search}%", f"%{search}%"])
        if categoria:
            sql += " AND d.IDCategoria = ?"
            params.append(categoria)
        if condicion:
            sql += " AND d.IDCondicion = ?"
            params.append(condicion)
        if centro:
            sql += " AND d.IDCentro = ?"
            params.append(centro)
        if lote:
            sql += " AND d.IDLote = ?"
            params.append(lote)

        sql += " ORDER BY d.IDDispositivo DESC"
        dispositivos = db.query_all(sql, tuple(params))
        return {"success": True, "count": len(dispositivos), "data": dispositivos}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/{id}")
def get_dispositivo_by_id(id: str):
    try:
        dispositivo = db.query_one("""
            SELECT 
                d.*,
                c.NombreCategoria,
                m.NombreMarca,
                cd.NombreCondicion,
                l.CodigoLote,
                ct.Nombre as NombreCentro,
                u.Nombre as NombreUsuario,
                t.NombreTratamiento
            FROM Dispositivo d
            JOIN Categoria c ON d.IDCategoria = c.IDCategoria
            JOIN Marca m ON d.IDMarca = m.IDMarca
            JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
            JOIN Lote l ON d.IDLote = l.IDLote
            JOIN Centro ct ON d.IDCentro = ct.IDCentro
            JOIN Usuario u ON d.IDUsuario = u.IDUsuario
            LEFT JOIN Tratamiento t ON d.IDTratamiento = t.IDTratamiento
            WHERE d.IDDispositivo = ? OR d.UUID = ?
        """, (int(id) if id.isdigit() else -1, id))

        if not dispositivo:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Dispositivo no encontrado"})

        real_id = dispositivo["IDDispositivo"]
        historial = db.query_all("""
            SELECT IDHistorial, FechaCreacion, Estado
            FROM Estado
            WHERE IDDispositivo = ?
            ORDER BY IDHistorial ASC
        """, (real_id,))

        evaluaciones = db.query_all("""
            SELECT e.IDEvaluacion, e.Fecha, e.Diagnostico, e.CostoEstimado, u.Nombre as Evaluador
            FROM EvaluacionTecnica e
            JOIN Usuario u ON e.IDUsuario = u.IDUsuario
            WHERE e.IDDispositivo = ?
        """, (real_id,))

        inventario = db.query_one("""
            SELECT i.IDInventario, i.Estante_Pasillo, i.FechaIngreso, c.Nombre as Centro
            FROM Inventario i
            JOIN Centro c ON i.IDCentro = c.IDCentro
            WHERE i.IDDispositivo = ?
        """, (real_id,))

        dispositivo["historial"] = historial
        dispositivo["evaluaciones"] = evaluaciones
        dispositivo["inventario"] = inventario

        return {"success": True, "data": dispositivo}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_dispositivo(item: DispositivoCreate):
    try:
        if not item.NumeroSerie.strip() or not item.Clasificacion.strip():
            raise HTTPException(
                status_code=400,
                detail={"success": False, "message": "Todos los campos obligatorios deben estar presentes."}
            )

        existing = db.query_one("SELECT IDDispositivo FROM Dispositivo WHERE NumeroSerie = ?", (item.NumeroSerie.strip(),))
        if existing:
            raise HTTPException(
                status_code=409,
                detail={"success": False, "message": f"El número de serie '{item.NumeroSerie}' ya está registrado en el sistema."}
            )

        device_uuid = str(uuid.uuid4())
        new_id = db.execute(
            """
            INSERT INTO Dispositivo (
                UUID, NumeroSerie, Clasificacion, IDCategoria, IDMarca, IDCondicion, 
                IDLote, IDCentro, IDUsuario, IDTratamiento, IDResultado
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                device_uuid,
                item.NumeroSerie.strip(),
                item.Clasificacion.strip(),
                item.IDCategoria,
                item.IDMarca,
                item.IDCondicion,
                item.IDLote,
                item.IDCentro,
                item.IDUsuario or 1,
                item.IDTratamiento,
                item.IDResultado
            )
        )

        # Estado inicial
        db.execute(
            "INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)",
            (new_id, item.EstadoInicial or "Registrado")
        )

        db.log_audit(
            item.IDUsuario or 1,
            "Dispositivo",
            "INSERT",
            f"Registro de RAEE serie {item.NumeroSerie} (UUID: {device_uuid})"
        )

        publish_raee_event(
            subject=f"Nuevo Dispositivo RAEE Registrado: {item.NumeroSerie}",
            message=f"Se ha registrado el equipo {item.NumeroSerie} ({item.Clasificacion}) con UUID {device_uuid}.",
            event_type="DISPOSITIVO_CREADO",
            metadata={"IDDispositivo": new_id, "UUID": device_uuid, "NumeroSerie": item.NumeroSerie}
        )

        created = db.query_one("SELECT * FROM Dispositivo WHERE IDDispositivo = ?", (new_id,))
        return {
            "success": True,
            "message": "Dispositivo RAEE registrado con éxito",
            "IDDispositivo": new_id,
            "UUID": device_uuid,
            "data": created
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.put("/{id}")
def update_dispositivo(id: int, item: DispositivoUpdate):
    try:
        current = db.query_one("SELECT * FROM Dispositivo WHERE IDDispositivo = ?", (id,))
        if not current:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Dispositivo no encontrado"})

        if item.NumeroSerie and item.NumeroSerie.strip() != current["NumeroSerie"]:
            clash = db.query_one(
                "SELECT IDDispositivo FROM Dispositivo WHERE NumeroSerie = ? AND IDDispositivo != ?",
                (item.NumeroSerie.strip(), id)
            )
            if clash:
                raise HTTPException(
                    status_code=409,
                    detail={"success": False, "message": f"El número de serie '{item.NumeroSerie}' ya pertenece a otro equipo."}
                )

        db.execute(
            """
            UPDATE Dispositivo SET
                NumeroSerie = COALESCE(?, NumeroSerie),
                Clasificacion = COALESCE(?, Clasificacion),
                IDCategoria = COALESCE(?, IDCategoria),
                IDMarca = COALESCE(?, IDMarca),
                IDCondicion = COALESCE(?, IDCondicion),
                IDLote = COALESCE(?, IDLote),
                IDCentro = COALESCE(?, IDCentro),
                IDTratamiento = ?
            WHERE IDDispositivo = ?
            """,
            (
                item.NumeroSerie.strip() if item.NumeroSerie else None,
                item.Clasificacion.strip() if item.Clasificacion else None,
                item.IDCategoria,
                item.IDMarca,
                item.IDCondicion,
                item.IDLote,
                item.IDCentro,
                item.IDTratamiento if item.IDTratamiento is not None else current["IDTratamiento"],
                id
            )
        )

        if item.NuevoEstado and item.NuevoEstado.strip():
            db.execute("INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)", (id, item.NuevoEstado.strip()))
            publish_raee_event(
                subject=f"Avance de Trazabilidad RAEE: {current['NumeroSerie']}",
                message=f"El equipo {current['NumeroSerie']} avanzó al estado: {item.NuevoEstado.strip()}",
                event_type="ESTADO_ACTUALIZADO",
                metadata={"IDDispositivo": id, "Estado": item.NuevoEstado.strip()}
            )

        nuevo_estado_desc = f" - Nuevo estado: {item.NuevoEstado}" if item.NuevoEstado else ""
        db.log_audit(
            item.IDUsuario or 1,
            "Dispositivo",
            "UPDATE",
            f"Actualización de datos para RAEE ID {id}{nuevo_estado_desc}"
        )

        updated = db.query_one("SELECT * FROM Dispositivo WHERE IDDispositivo = ?", (id,))
        return {"success": True, "message": "Dispositivo actualizado exitosamente", "data": updated}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.delete("/{id}")
def delete_dispositivo(id: int):
    try:
        existing = db.query_one("SELECT NumeroSerie FROM Dispositivo WHERE IDDispositivo = ?", (id,))
        if not existing:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Dispositivo no encontrado"})

        db.execute("DELETE FROM Dispositivo WHERE IDDispositivo = ?", (id,))
        db.log_audit(1, "Dispositivo", "DELETE", f"Eliminación de RAEE {existing['NumeroSerie']} (ID {id})")

        return {"success": True, "message": f"Dispositivo {existing['NumeroSerie']} eliminado correctamente"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/{id}/estados")
def add_estado(id: int, item: EstadoCreate):
    try:
        if not item.estado.strip():
            raise HTTPException(status_code=400, detail={"success": False, "message": "El nombre del estado es obligatorio"})

        device = db.query_one("SELECT IDDispositivo, NumeroSerie FROM Dispositivo WHERE IDDispositivo = ?", (id,))
        if not device:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Dispositivo no encontrado"})

        db.execute("INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, ?)", (id, item.estado.strip()))
        db.log_audit(1, "Estado", "INSERT", f"Nuevo estado para {device['NumeroSerie']}: {item.estado}")

        publish_raee_event(
            subject=f"Avance de Trazabilidad: {device['NumeroSerie']}",
            message=f"Nuevo evento registrado en la cadena de custodia: {item.estado.strip()}",
            event_type="ESTADO_REGISTRADO",
            metadata={"IDDispositivo": id, "NumeroSerie": device["NumeroSerie"], "Estado": item.estado.strip()}
        )

        historial = db.query_all("SELECT * FROM Estado WHERE IDDispositivo = ? ORDER BY IDHistorial ASC", (id,))
        return {"success": True, "message": "Estado registrado en la trazabilidad", "data": historial}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

