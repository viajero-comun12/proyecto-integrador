from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from typing import Optional, List
from datetime import date
import uuid
from db import database as db

router = APIRouter(prefix="/evaluaciones", tags=["Evaluaciones Técnicas"])

class EvidenciaItem(BaseModel):
    RutaURL_S3: str
    Tipo: Optional[str] = "Fotografía de Diagnóstico"

class EvaluacionCreate(BaseModel):
    IDUsuario: Optional[int] = 3
    IDDispositivo: Optional[int] = None
    Fecha: Optional[str] = None
    Diagnostico: str
    CostoEstimado: Optional[float] = 0.0
    Evidencias: Optional[List[EvidenciaItem]] = []

class EvaluacionUpdate(BaseModel):
    Diagnostico: Optional[str] = None
    CostoEstimado: Optional[float] = None
    Fecha: Optional[str] = None
    IDDispositivo: Optional[int] = None

@router.get("")
@router.get("/")
def get_evaluaciones():
    try:
        evaluaciones = db.query_all("""
            SELECT 
                e.IDEvaluacion,
                e.UUID,
                e.Fecha,
                e.Diagnostico,
                e.CostoEstimado,
                e.IDUsuario,
                u.Nombre as NombreEvaluador,
                e.IDDispositivo,
                d.NumeroSerie,
                d.Clasificacion,
                d.ImagenURL as ImagenDispositivo,
                c.NombreCategoria,
                m.NombreMarca
            FROM EvaluacionTecnica e
            JOIN Usuario u ON e.IDUsuario = u.IDUsuario
            LEFT JOIN Dispositivo d ON e.IDDispositivo = d.IDDispositivo
            LEFT JOIN Categoria c ON d.IDCategoria = c.IDCategoria
            LEFT JOIN Marca m ON d.IDMarca = m.IDMarca
            ORDER BY e.IDEvaluacion DESC
        """)

        ev_ids = [str(e["IDEvaluacion"]) for e in evaluaciones]
        evidencias = []
        if ev_ids:
            evidencias = db.query_all(f"""
                SELECT IDEvidencia, UUID, IDEvaluacion, RutaURL_S3, Tipo
                FROM Evidencia
                WHERE IDEvaluacion IN ({','.join(ev_ids)})
            """)

        data = []
        for e in evaluaciones:
            e_copy = dict(e)
            e_copy["evidencias"] = [ev for ev in evidencias if ev["IDEvaluacion"] == e["IDEvaluacion"]]
            data.append(e_copy)

        return {"success": True, "count": len(data), "data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/{id}")
def get_evaluacion_by_id(id: str):
    try:
        evaluacion = db.query_one("""
            SELECT 
                e.*,
                u.Nombre as NombreEvaluador,
                d.NumeroSerie,
                d.Clasificacion,
                d.ImagenURL as ImagenDispositivo,
                c.NombreCategoria,
                m.NombreMarca
            FROM EvaluacionTecnica e
            JOIN Usuario u ON e.IDUsuario = u.IDUsuario
            LEFT JOIN Dispositivo d ON e.IDDispositivo = d.IDDispositivo
            LEFT JOIN Categoria c ON d.IDCategoria = c.IDCategoria
            LEFT JOIN Marca m ON d.IDMarca = m.IDMarca
            WHERE e.IDEvaluacion = ? OR e.UUID = ?
        """, (int(id) if id.isdigit() else -1, id))

        if not evaluacion:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Evaluación técnica no encontrada"})

        real_id = evaluacion["IDEvaluacion"]
        evidencias = db.query_all("SELECT * FROM Evidencia WHERE IDEvaluacion = ?", (real_id,))
        evaluacion["evidencias"] = evidencias

        return {"success": True, "data": evaluacion}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("", status_code=status.HTTP_201_CREATED)
@router.post("/", status_code=status.HTTP_201_CREATED)
def create_evaluacion(item: EvaluacionCreate):
    try:
        if not item.Diagnostico.strip():
            raise HTTPException(status_code=400, detail={"success": False, "message": "El diagnóstico técnico es obligatorio"})

        fecha_val = item.Fecha or date.today().isoformat()
        eval_uuid = str(uuid.uuid4())
        new_eval_id = db.execute(
            """
            INSERT INTO EvaluacionTecnica (UUID, IDUsuario, IDDispositivo, Fecha, Diagnostico, CostoEstimado)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (eval_uuid, item.IDUsuario or 3, item.IDDispositivo, fecha_val, item.Diagnostico.strip(), float(item.CostoEstimado or 0.0))
        )

        first_image_url = None
        if item.Evidencias:
            for ev in item.Evidencias:
                if ev.RutaURL_S3 and ev.RutaURL_S3.strip():
                    url_clean = ev.RutaURL_S3.strip()
                    tipo_clean = ev.Tipo or "Fotografía de Diagnóstico"
                    ev_uuid = str(uuid.uuid4())
                    db.execute(
                        """
                        INSERT INTO Evidencia (UUID, IDEvaluacion, RutaURL_S3, Tipo)
                        VALUES (?, ?, ?, ?)
                        """,
                        (ev_uuid, new_eval_id, url_clean, tipo_clean)
                    )
                    if not first_image_url and not url_clean.lower().endswith(".pdf") and "pdf" not in tipo_clean.lower():
                        first_image_url = url_clean

        if item.IDDispositivo:
            # Compartir imagen: si el dispositivo no tiene foto principal aún, asignar la primera foto de evidencia
            if first_image_url:
                disp = db.query_one("SELECT ImagenURL FROM Dispositivo WHERE IDDispositivo = ?", (item.IDDispositivo,))
                if disp and not disp.get("ImagenURL"):
                    db.execute("UPDATE Dispositivo SET ImagenURL = ? WHERE IDDispositivo = ?", (first_image_url, item.IDDispositivo))

            db.execute(
                "INSERT INTO Estado (IDDispositivo, Estado) VALUES (?, 'Evaluación Técnica Realizada')",
                (item.IDDispositivo,)
            )

        db.log_audit(
            item.IDUsuario or 3,
            "EvaluacionTecnica",
            "INSERT",
            f"Diagnóstico para RAEE ID {item.IDDispositivo or 'N/A'} (Eval #{new_eval_id})"
        )

        created = db.query_one("SELECT * FROM EvaluacionTecnica WHERE IDEvaluacion = ?", (new_eval_id,))
        evidencias_guardadas = db.query_all("SELECT * FROM Evidencia WHERE IDEvaluacion = ?", (new_eval_id,))
        created["evidencias"] = evidencias_guardadas

        return {
            "success": True,
            "message": "Evaluación técnica registrada exitosamente",
            "data": created
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.put("/{id}")
def update_evaluacion(id: int, item: EvaluacionUpdate):
    try:
        current = db.query_one("SELECT * FROM EvaluacionTecnica WHERE IDEvaluacion = ?", (id,))
        if not current:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Evaluación técnica no encontrada"})

        db.execute(
            """
            UPDATE EvaluacionTecnica SET
                Diagnostico = COALESCE(?, Diagnostico),
                CostoEstimado = COALESCE(?, CostoEstimado),
                Fecha = COALESCE(?, Fecha),
                IDDispositivo = COALESCE(?, IDDispositivo)
            WHERE IDEvaluacion = ?
            """,
            (item.Diagnostico, item.CostoEstimado, item.Fecha, item.IDDispositivo, id)
        )

        db.log_audit(1, "EvaluacionTecnica", "UPDATE", f"Actualización de Evaluación #{id}")
        updated = db.query_one("SELECT * FROM EvaluacionTecnica WHERE IDEvaluacion = ?", (id,))
        return {"success": True, "message": "Evaluación actualizada", "data": updated}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.post("/{id}/evidencias", status_code=status.HTTP_201_CREATED)
def add_evidencia_to_evaluacion(id: int, item: EvidenciaItem):
    """Permite adjuntar imágenes adicionales o reportes PDF a una evaluación existente (mismo bucket S3)."""
    try:
        ev_parent = db.query_one("SELECT IDEvaluacion, IDDispositivo FROM EvaluacionTecnica WHERE IDEvaluacion = ?", (id,))
        if not ev_parent:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Evaluación técnica no encontrada"})

        url_clean = (item.RutaURL_S3 or "").strip()
        if not url_clean:
            raise HTTPException(status_code=400, detail={"success": False, "message": "La URL de la evidencia es obligatoria"})

        tipo_clean = item.Tipo or ("Informe PDF" if url_clean.lower().endswith(".pdf") else "Fotografía Técnica")
        ev_uuid = str(uuid.uuid4())
        new_evi_id = db.execute(
            """
            INSERT INTO Evidencia (UUID, IDEvaluacion, RutaURL_S3, Tipo)
            VALUES (?, ?, ?, ?)
            """,
            (ev_uuid, id, url_clean, tipo_clean)
        )

        # Si el dispositivo vinculado no tiene foto principal aún y esto es una imagen, compartirla
        disp_id = ev_parent.get("IDDispositivo")
        if disp_id and not url_clean.lower().endswith(".pdf") and "pdf" not in tipo_clean.lower():
            disp = db.query_one("SELECT ImagenURL FROM Dispositivo WHERE IDDispositivo = ?", (disp_id,))
            if disp and not disp.get("ImagenURL"):
                db.execute("UPDATE Dispositivo SET ImagenURL = ? WHERE IDDispositivo = ?", (url_clean, disp_id))

        db.log_audit(1, "Evidencia", "INSERT", f"Evidencia adjunta ({tipo_clean}) a Evaluación #{id}")
        created = db.query_one("SELECT * FROM Evidencia WHERE IDEvidencia = ?", (new_evi_id,))
        return {"success": True, "message": "Evidencia agregada exitosamente", "data": created}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})


@router.delete("/{id}")
def delete_evaluacion(id: int):
    try:
        existing = db.query_one("SELECT IDEvaluacion FROM EvaluacionTecnica WHERE IDEvaluacion = ?", (id,))
        if not existing:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Evaluación técnica no encontrada"})

        db.execute("DELETE FROM EvaluacionTecnica WHERE IDEvaluacion = ?", (id,))
        db.log_audit(1, "EvaluacionTecnica", "DELETE", f"Eliminación de Evaluación #{id}")
        return {"success": True, "message": "Evaluación técnica eliminada"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

