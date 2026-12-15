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

class InventarioUpdate(BaseModel):
    IDDispositivo: Optional[int] = None
    Estante_Pasillo: Optional[str] = None
    IDCentro: Optional[int] = None
    liberar: Optional[bool] = False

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
                c.Direccion as DireccionCentro,
                cap.Capacidad as CapacidadCentro,
                cap.UnidadMedida as UnidadCapacidad,
                (SELECT COUNT(*) FROM Inventario i2 WHERE i2.IDCentro = i.IDCentro AND i2.IDDispositivo IS NOT NULL) as OcupadosCentro,
                (SELECT COUNT(*) FROM Inventario i3 WHERE i3.IDCentro = i.IDCentro) as TotalEstantesCentro,
                i.IDDispositivo,
                d.NumeroSerie,
                d.Clasificacion,
                d.PesoKg,
                d.ImagenURL,
                cat.NombreCategoria,
                m.NombreMarca,
                cd.NombreCondicion,
                (SELECT COUNT(*) FROM Alerta a WHERE a.IDInventario = i.IDInventario AND a.Activa = 1) as AlertasActivas
            FROM Inventario i
            JOIN Centro c ON i.IDCentro = c.IDCentro
            LEFT JOIN Capacidad cap ON c.IDCapacidad = cap.IDCapacidad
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

@router.put("/{id}")
def update_inventario(id: int, item: InventarioUpdate):
    """Permite ocupar un estante asignando un dispositivo RAEE o liberarlo (dejarlo disponible sin borrar el estante)."""
    try:
        current = db.query_one("SELECT * FROM Inventario WHERE IDInventario = ?", (id,))
        if not current:
            raise HTTPException(status_code=404, detail={"success": False, "message": "Posición de inventario no encontrada"})

        if item.liberar:
            next_disp = None
            accion_desc = f"Liberado estante {current['Estante_Pasillo']} (ahora disponible)"
        elif item.IDDispositivo is not None:
            next_disp = int(item.IDDispositivo)
            # Evitar que el mismo dispositivo esté ocupado en dos estantes distintos
            db.execute("UPDATE Inventario SET IDDispositivo = NULL WHERE IDDispositivo = ? AND IDInventario != ?", (next_disp, id))
            accion_desc = f"Asignado dispositivo #{next_disp} al estante {item.Estante_Pasillo or current['Estante_Pasillo']}"
        else:
            next_disp = current["IDDispositivo"]
            accion_desc = f"Actualizado estante #{id}"

        db.execute(
            """
            UPDATE Inventario SET
                IDDispositivo = ?,
                Estante_Pasillo = COALESCE(?, Estante_Pasillo),
                IDCentro = COALESCE(?, IDCentro),
                FechaIngreso = datetime('now', 'localtime')
            WHERE IDInventario = ?
            """,
            (
                next_disp,
                item.Estante_Pasillo.strip() if item.Estante_Pasillo else None,
                item.IDCentro,
                id
            )
        )

        db.log_audit(1, "Inventario", "UPDATE", accion_desc)
        updated = db.query_one("SELECT * FROM Inventario WHERE IDInventario = ?", (id,))
        return {"success": True, "message": accion_desc, "data": updated}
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
    """Calcula en tiempo real los Indicadores Ambientales y de Bodega desde Inventario, Centro y Dispositivo."""
    try:
        live_indicators = []
        next_id = 1

        # 1. Ocupación real por cada Centro de Acopio (coincide 100% con el modal de cada estante)
        centros_occ = db.query_all("""
            SELECT
                c.IDCentro,
                c.Nombre as CentroNombre,
                COUNT(i.IDInventario) as total_estantes,
                SUM(CASE WHEN i.IDDispositivo IS NOT NULL THEN 1 ELSE 0 END) as ocupados
            FROM Centro c
            LEFT JOIN Inventario i ON c.IDCentro = i.IDCentro
            GROUP BY c.IDCentro, c.Nombre
            ORDER BY c.IDCentro ASC
        """)
        for row in centros_occ:
            total_est = int(row["total_estantes"] or 0)
            ocup = int(row["ocupados"] or 0)
            pct = round((ocup / total_est) * 100, 1) if total_est > 0 else 0.0
            live_indicators.append({
                "IDIndicador": next_id,
                "IDInventario": None,
                "Nombre": f"Ocupación {row['CentroNombre']} (%)",
                "Tipo": "Capacidad",
                "Valor": pct,
                "Detalle": f"{ocup} de {total_est} estantes ocupados",
                "CentroNombre": row["CentroNombre"],
            })
            next_id += 1

        # 2. Peso total y CO2e evitado real de todos los equipos actualmente alojados en bodega
        bodega_rows = db.query_all("""
            SELECT d.PesoKg, cd.NombreCondicion
            FROM Inventario i
            JOIN Dispositivo d ON i.IDDispositivo = d.IDDispositivo
            LEFT JOIN Condicion cd ON d.IDCondicion = cd.IDCondicion
        """)
        peso_total = 0.0
        co2_total = 0.0
        for r in bodega_rows:
            kg = float(r.get("PesoKg") or 0.0)
            peso_total += kg
            cond = (r.get("NombreCondicion") or "").lower()
            factor = 4.2 if any(k in cond for k in ("funcional", "reacondicion", "reúso", "reuso", "reparable")) else 1.8
            co2_total += kg * factor

        live_indicators.append({
            "IDIndicador": next_id,
            "IDInventario": None,
            "Nombre": "Peso Total en Bodega (kg)",
            "Tipo": "Ambiental",
            "Valor": round(peso_total, 2),
            "Detalle": f"{len(bodega_rows)} equipos alojados en estantes",
            "CentroNombre": "Todas las plantas",
        })
        next_id += 1

        live_indicators.append({
            "IDIndicador": next_id,
            "IDInventario": None,
            "Nombre": "CO₂e Evitado en Bodega (kg)",
            "Tipo": "ODS 13",
            "Valor": round(co2_total, 1),
            "Detalle": "Suma de aportes individuales en bodega",
            "CentroNombre": "Todas las plantas",
        })

        return {"success": True, "count": len(live_indicators), "data": live_indicators}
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

