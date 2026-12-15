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
    PesoKg: Optional[float] = 0.0
    ImagenURL: Optional[str] = None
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
    PesoKg: Optional[float] = None
    ImagenURL: Optional[str] = None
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
                d.PesoKg,
                d.ImagenURL,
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

@router.get("/reporte-trazabilidad")
def get_reporte_trazabilidad_individual(
    q: Optional[str] = Query(None, description="Buscar por nombre, UUID, número de serie o # de solicitud"),
    dispositivo_id: Optional[int] = Query(None),
    solicitud_id: Optional[int] = Query(None),
):
    """
    Consolidado integral de trazabilidad para un Dispositivo RAEE o Solicitud Logística.
    Permite buscar por nombre/modelo, UUID, número de serie o ID de solicitud y devuelve
    ficha técnica, proceso logístico, evaluaciones + S3, inventario, alertas, auditoría y métricas ODS.
    """
    try:
        term = (q or "").strip()
        clean_num = term.lstrip("#").strip()
        is_num = clean_num.isdigit()
        num_val = int(clean_num) if is_num else -1

        matched_dispositivos = []
        matched_solicitudes = []

        if term:
            like = f"%{term}%"
            matched_dispositivos = db.query_all(
                """
                SELECT
                    d.IDDispositivo, d.UUID, d.NumeroSerie, d.Clasificacion, d.PesoKg, d.ImagenURL,
                    m.NombreMarca, c.NombreCategoria, ct.Nombre as NombreCentro,
                    (SELECT e.Estado FROM Estado e WHERE e.IDDispositivo = d.IDDispositivo ORDER BY e.IDHistorial DESC LIMIT 1) as UltimoEstado
                FROM Dispositivo d
                JOIN Marca m ON d.IDMarca = m.IDMarca
                JOIN Categoria c ON d.IDCategoria = c.IDCategoria
                JOIN Centro ct ON d.IDCentro = ct.IDCentro
                LEFT JOIN Lote l ON d.IDLote = l.IDLote
                WHERE LOWER(d.Clasificacion) LIKE LOWER(?)
                   OR LOWER(d.NumeroSerie) LIKE LOWER(?)
                   OR LOWER(COALESCE(d.UUID, '')) LIKE LOWER(?)
                   OR LOWER(COALESCE(l.CodigoLote, '')) LIKE LOWER(?)
                   OR d.IDDispositivo = ?
                ORDER BY d.IDDispositivo DESC
                LIMIT 12
                """,
                (like, like, like, like, num_val),
            )
            matched_solicitudes = db.query_all(
                """
                SELECT
                    s.IDSolicitud, s.UUID, s.Estado, s.FechaCreacion, s.IDDispositivo,
                    c.Nombre as NombreCentro, u.Nombre as NombreUsuario,
                    d.Clasificacion as DispositivoClasificacion, d.NumeroSerie as DispositivoSerie
                FROM Solicitud s
                JOIN Centro c ON s.IDCentro = c.IDCentro
                JOIN Usuario u ON s.IDUsuario = u.IDUsuario
                LEFT JOIN Dispositivo d ON s.IDDispositivo = d.IDDispositivo
                WHERE LOWER(COALESCE(s.UUID, '')) LIKE LOWER(?)
                   OR s.IDSolicitud = ?
                   OR LOWER(COALESCE(d.Clasificacion, '')) LIKE LOWER(?)
                   OR LOWER(COALESCE(d.NumeroSerie, '')) LIKE LOWER(?)
                   OR LOWER(COALESCE(d.UUID, '')) LIKE LOWER(?)
                ORDER BY s.IDSolicitud DESC
                LIMIT 12
                """,
                (like, num_val, like, like, like),
            )

        # Resolver objetivo principal si no se especificó ID explícito
        target_disp_id = dispositivo_id
        target_sol_id = solicitud_id
        if not target_disp_id and not target_sol_id and term:
            exact_disp = next(
                (
                    d for d in matched_dispositivos
                    if (d.get("UUID") and d["UUID"].lower() == term.lower())
                    or (d.get("NumeroSerie") and d["NumeroSerie"].lower() == term.lower())
                    or (is_num and d["IDDispositivo"] == num_val)
                ),
                None,
            )
            exact_sol = next(
                (
                    s for s in matched_solicitudes
                    if (s.get("UUID") and s["UUID"].lower() == term.lower())
                    or (is_num and s["IDSolicitud"] == num_val and not exact_disp)
                ),
                None,
            )
            if exact_disp:
                target_disp_id = exact_disp["IDDispositivo"]
            elif exact_sol:
                target_sol_id = exact_sol["IDSolicitud"]
            elif len(matched_dispositivos) == 1:
                target_disp_id = matched_dispositivos[0]["IDDispositivo"]
            elif len(matched_solicitudes) == 1 and not matched_dispositivos:
                target_sol_id = matched_solicitudes[0]["IDSolicitud"]

        if not target_disp_id and not target_sol_id:
            return {
                "success": True,
                "query": term,
                "matches": {
                    "dispositivos": matched_dispositivos,
                    "solicitudes": matched_solicitudes,
                },
                "report": None,
            }

        # Si se consultó por solicitud, resolver también su dispositivo vinculado si existe
        primary_solicitud = None
        if target_sol_id:
            primary_solicitud = db.query_one(
                """
                SELECT s.*, u.Nombre as NombreUsuario, u.Correo as CorreoUsuario,
                       c.Nombre as NombreCentro, c.Direccion as DireccionCentro
                FROM Solicitud s
                JOIN Usuario u ON s.IDUsuario = u.IDUsuario
                JOIN Centro c ON s.IDCentro = c.IDCentro
                WHERE s.IDSolicitud = ?
                """,
                (target_sol_id,),
            )
            if not primary_solicitud:
                raise HTTPException(status_code=404, detail={"success": False, "message": "Solicitud no encontrada"})
            if not target_disp_id and primary_solicitud.get("IDDispositivo"):
                target_disp_id = primary_solicitud["IDDispositivo"]

        dispositivo = None
        historial_estados = []
        evaluaciones = []
        inventario = []
        alertas = []

        if target_disp_id:
            dispositivo = db.query_one(
                """
                SELECT
                    d.*,
                    c.NombreCategoria,
                    m.NombreMarca,
                    cd.NombreCondicion,
                    l.CodigoLote,
                    l.FechaRegistro as FechaLote,
                    ct.Nombre as NombreCentro,
                    ct.Direccion as DireccionCentro,
                    u.Nombre as NombreUsuario,
                    u.Correo as CorreoUsuario,
                    t.NombreTratamiento,
                    t.Descripcion as DescripcionTratamiento
                FROM Dispositivo d
                JOIN Categoria c ON d.IDCategoria = c.IDCategoria
                JOIN Marca m ON d.IDMarca = m.IDMarca
                JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
                JOIN Lote l ON d.IDLote = l.IDLote
                JOIN Centro ct ON d.IDCentro = ct.IDCentro
                JOIN Usuario u ON d.IDUsuario = u.IDUsuario
                LEFT JOIN Tratamiento t ON d.IDTratamiento = t.IDTratamiento
                WHERE d.IDDispositivo = ?
                """,
                (target_disp_id,),
            )
            if not dispositivo:
                raise HTTPException(status_code=404, detail={"success": False, "message": "Dispositivo no encontrado"})

            historial_estados = db.query_all(
                "SELECT * FROM Estado WHERE IDDispositivo = ? ORDER BY IDHistorial ASC",
                (target_disp_id,),
            )
            evaluaciones = db.query_all(
                """
                SELECT e.*, e.Fecha as FechaEvaluacion, u.Nombre as Tecnico
                FROM EvaluacionTecnica e
                LEFT JOIN Usuario u ON e.IDUsuario = u.IDUsuario
                WHERE e.IDDispositivo = ?
                ORDER BY e.IDEvaluacion DESC
                """,
                (target_disp_id,),
            )
            for ev in evaluaciones:
                ev["evidencias"] = db.query_all(
                    "SELECT * FROM Evidencia WHERE IDEvaluacion = ? ORDER BY IDEvidencia DESC",
                    (ev["IDEvaluacion"],),
                )
            inventario = db.query_all(
                """
                SELECT i.*, i.Estante_Pasillo as UbicacionFisica, c.Nombre as NombreCentro
                FROM Inventario i
                LEFT JOIN Centro c ON i.IDCentro = c.IDCentro
                WHERE i.IDDispositivo = ?
                ORDER BY i.IDInventario DESC
                """,
                (target_disp_id,),
            )
            alertas = db.query_all(
                """
                SELECT
                    a.IDAlerta,
                    a.IDInventario,
                    a.Nombre as Mensaje,
                    a.Tipo,
                    a.FechaCreacion,
                    a.Activa,
                    CASE WHEN a.Activa = 0 THEN 1 ELSE 0 END as Resuelta
                FROM Alerta a
                LEFT JOIN Inventario i ON a.IDInventario = i.IDInventario
                WHERE i.IDDispositivo = ? OR a.Nombre LIKE ?
                ORDER BY a.IDAlerta DESC
                LIMIT 10
                """,
                (target_disp_id, f"%{dispositivo.get('NumeroSerie') or ''}%"),
            )

        # Solicitudes y movimientos asociados
        solicitudes_list = []
        if target_disp_id:
            solicitudes_list = db.query_all(
                """
                SELECT s.*, u.Nombre as NombreUsuario, u.Correo as CorreoUsuario,
                       c.Nombre as NombreCentro, c.Direccion as DireccionCentro
                FROM Solicitud s
                JOIN Usuario u ON s.IDUsuario = u.IDUsuario
                JOIN Centro c ON s.IDCentro = c.IDCentro
                WHERE s.IDDispositivo = ?
                ORDER BY s.IDSolicitud DESC
                """,
                (target_disp_id,),
            )
        if primary_solicitud and not any(s["IDSolicitud"] == primary_solicitud["IDSolicitud"] for s in solicitudes_list):
            solicitudes_list.insert(0, primary_solicitud)

        total_movimientos = 0
        for s in solicitudes_list:
            movs = db.query_all(
                """
                SELECT
                    m.IDMovimiento, m.UUID, m.Fecha, m.Tipo,
                    r.FechaProgramada, r.DireccionRecoleccion, r.NombreTransportista, r.Observaciones,
                    rc.FechaRecepcion
                FROM Movimiento m
                LEFT JOIN Recoleccion r ON m.IDMovimiento = r.IDMovimiento
                LEFT JOIN Recepcion rc ON m.IDMovimiento = rc.IDMovimiento
                WHERE m.IDSolicitud = ?
                ORDER BY m.IDMovimiento ASC
                """,
                (s["IDSolicitud"],),
            )
            s["movimientos"] = movs
            total_movimientos += len(movs)

        # Auditoría relacionada (quién, cuándo, IP y zona)
        audit_clauses = []
        audit_params = []
        if dispositivo:
            audit_clauses.append("a.Detalle LIKE ?")
            audit_params.append(f"%#{dispositivo['IDDispositivo']}%")
            if dispositivo.get("NumeroSerie"):
                audit_clauses.append("a.Detalle LIKE ?")
                audit_params.append(f"%{dispositivo['NumeroSerie']}%")
            if dispositivo.get("UUID"):
                audit_clauses.append("a.Detalle LIKE ?")
                audit_params.append(f"%{dispositivo['UUID'][:12]}%")
        for s in solicitudes_list:
            audit_clauses.append("a.Detalle LIKE ?")
            audit_params.append(f"%Solicitud #{s['IDSolicitud']}%")
            if s.get("UUID"):
                audit_clauses.append("a.Detalle LIKE ?")
                audit_params.append(f"%{s['UUID'][:12]}%")

        auditoria_logs = []
        if audit_clauses:
            auditoria_logs = db.query_all(
                f"""
                SELECT a.IDAuditoria, a.TablaAfectada, a.AccionRealizada, a.FechaHora, a.Detalle,
                       u.Nombre as NombreUsuario, r.NombreRol
                FROM Auditoria a
                LEFT JOIN Usuario u ON a.IDUsuario = u.IDUsuario
                LEFT JOIN Rol r ON u.IDRol = r.IDRol
                WHERE {' OR '.join(audit_clauses)}
                ORDER BY a.IDAuditoria DESC
                LIMIT 25
                """,
                tuple(audit_params),
            )

        # Cálculo de métricas ODS, costos y avance del ciclo de vida
        peso_kg = float((dispositivo or {}).get("PesoKg") or 0.0)
        co2_evitado_kg = round(peso_kg * 1.45, 2)
        arboles_equiv = round(co2_evitado_kg / 21.0, 2) if co2_evitado_kg > 0 else 0.0
        costo_tratamiento = round(sum(float(ev.get("CostoEstimado") or 0.0) for ev in evaluaciones), 2)
        total_evidencias_s3 = sum(len(ev.get("evidencias") or []) for ev in evaluaciones)

        etapa_actual = "Registrado"
        progreso_pct = 20
        if solicitudes_list:
            est_sol = str(solicitudes_list[0].get("Estado") or "").lower()
            if "complet" in est_sol:
                etapa_actual = "Proceso Logístico Completado"
                progreso_pct = 100
            elif "recep" in est_sol:
                etapa_actual = "Recepcionado en Centro"
                progreso_pct = 65
            elif "recolec" in est_sol or "proceso" in est_sol:
                etapa_actual = "En Recolección / Tránsito"
                progreso_pct = 45
            else:
                etapa_actual = "Solicitud Pendiente de Retiro"
                progreso_pct = 30
        if evaluaciones and progreso_pct < 85:
            etapa_actual = "Evaluado Técnicamente"
            progreso_pct = 85
        if dispositivo and dispositivo.get("NombreTratamiento"):
            etapa_actual = f"En Tratamiento ({dispositivo['NombreTratamiento']})"
            progreso_pct = max(progreso_pct, 95)
        if historial_estados:
            ultimo = str(historial_estados[-1].get("Estado") or "")
            if any(k in ultimo.lower() for k in ("complet", "donad", "reciclad", "cerrad")):
                etapa_actual = ultimo
                progreso_pct = 100

        return {
            "success": True,
            "query": term,
            "matches": {
                "dispositivos": matched_dispositivos,
                "solicitudes": matched_solicitudes,
            },
            "report": {
                "tipo_consulta": "solicitud" if (target_sol_id and not dispositivo_id) else "dispositivo",
                "generado_en": db.query_one("SELECT CURRENT_TIMESTAMP as ts")["ts"] if db.get_db_type() == "mysql" else db.query_one("SELECT datetime('now', 'localtime') as ts")["ts"],
                "dispositivo": dispositivo,
                "solicitud_principal": primary_solicitud or (solicitudes_list[0] if solicitudes_list else None),
                "historial_estados": historial_estados,
                "solicitudes": solicitudes_list,
                "evaluaciones": evaluaciones,
                "inventario": inventario,
                "alertas": alertas,
                "auditoria": auditoria_logs,
                "metricas": {
                    "peso_kg": round(peso_kg, 2),
                    "co2_evitado_kg": co2_evitado_kg,
                    "arboles_equivalentes": arboles_equiv,
                    "costo_tratamiento_usd": costo_tratamiento,
                    "total_evidencias_s3": total_evidencias_s3,
                    "total_movimientos": total_movimientos,
                    "total_evaluaciones": len(evaluaciones),
                    "total_solicitudes": len(solicitudes_list),
                    "total_eventos_auditoria": len(auditoria_logs),
                    "etapa_actual": etapa_actual,
                    "progreso_ciclo_pct": progreso_pct,
                },
            },
        }
    except HTTPException:
        raise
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

        evidencias = db.query_all("""
            SELECT ev.IDEvidencia, ev.IDEvaluacion, ev.RutaURL_S3, ev.Tipo
            FROM Evidencia ev
            JOIN EvaluacionTecnica et ON ev.IDEvaluacion = et.IDEvaluacion
            WHERE et.IDDispositivo = ?
            ORDER BY ev.IDEvidencia DESC
        """, (real_id,))

        dispositivo["historial"] = historial
        dispositivo["evaluaciones"] = evaluaciones
        dispositivo["evidencias"] = evidencias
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
                UUID, NumeroSerie, Clasificacion, PesoKg, ImagenURL, IDCategoria, IDMarca, IDCondicion, 
                IDLote, IDCentro, IDUsuario, IDTratamiento, IDResultado
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                device_uuid,
                item.NumeroSerie.strip(),
                item.Clasificacion.strip(),
                float(item.PesoKg or 0.0),
                item.ImagenURL.strip() if item.ImagenURL else None,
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
                PesoKg = COALESCE(?, PesoKg),
                ImagenURL = ?,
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
                float(item.PesoKg) if item.PesoKg is not None else None,
                item.ImagenURL.strip() if item.ImagenURL else (None if item.ImagenURL == "" else current.get("ImagenURL")),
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

