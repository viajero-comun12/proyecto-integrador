from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel
from typing import Optional
from db import database as db

router = APIRouter(prefix="/auditoria", tags=["Auditoría"])


class AuditoriaEventoCreate(BaseModel):
    TablaAfectada: Optional[str] = "Reporte"
    AccionRealizada: Optional[str] = "INSERT"
    Detalle: str


@router.post("/evento", status_code=status.HTTP_201_CREATED)
def registrar_evento_auditoria(item: AuditoriaEventoCreate):
    """Registra eventos de reportes, exportaciones o avances del proyecto con IP y operador."""
    try:
        detalle = (item.Detalle or "").strip()
        if not detalle:
            raise HTTPException(status_code=400, detail={"success": False, "message": "Detalle es obligatorio"})
        accion = (item.AccionRealizada or "INSERT").strip().upper()
        if accion not in ("INSERT", "UPDATE", "DELETE", "EXPORT", "REPORT"):
            accion = "INSERT"
        tabla = (item.TablaAfectada or "Reporte").strip()[:60]
        db.log_audit(None, tabla, accion, detalle)
        return {"success": True, "message": "Evento registrado en auditoría"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("")
@router.get("/")
def get_auditoria(
    tabla: Optional[str] = None,
    accion: Optional[str] = None,
    limit: Optional[int] = 50
):
    try:
        sql = """
            SELECT 
                a.IDAuditoria,
                a.TablaAfectada,
                a.AccionRealizada,
                a.FechaHora,
                a.Detalle,
                u.IDUsuario,
                u.Nombre as NombreUsuario,
                u.Correo as CorreoUsuario,
                r.NombreRol
            FROM Auditoria a
            LEFT JOIN Usuario u ON a.IDUsuario = u.IDUsuario
            LEFT JOIN Rol r ON u.IDRol = r.IDRol
            WHERE 1=1
        """
        params = []
        if tabla:
            sql += " AND a.TablaAfectada = ?"
            params.append(tabla)
        if accion:
            sql += " AND a.AccionRealizada = ?"
            params.append(accion)

        sql += " ORDER BY a.IDAuditoria DESC LIMIT ?"
        params.append(limit or 50)

        logs = db.query_all(sql, tuple(params))
        return {"success": True, "count": len(logs), "data": logs}
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

