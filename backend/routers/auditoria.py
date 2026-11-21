from fastapi import APIRouter, HTTPException, Query
from typing import Optional
from db import database as db

router = APIRouter(prefix="/auditoria", tags=["Auditoría"])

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

