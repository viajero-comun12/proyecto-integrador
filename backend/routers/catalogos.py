from fastapi import APIRouter, HTTPException
from db import database as db
from services.cache_service import cache_get, cache_set

router = APIRouter(prefix="/catalogos", tags=["Catálogos"])

@router.get("/all")
def get_all_catalogos():
    try:
        cached = cache_get("catalogos:all")
        if cached is not None:
            return {"success": True, "cache": "HIT (ElastiCache Redis)", "data": cached}
        roles = db.query_all("SELECT * FROM Rol ORDER BY NombreRol")
        organizaciones = db.query_all("SELECT * FROM Organizacion ORDER BY NombreEmpresa")
        usuarios = db.query_all("""
            SELECT u.IDUsuario, u.Nombre, u.Correo, r.NombreRol, o.NombreEmpresa
            FROM Usuario u
            JOIN Rol r ON u.IDRol = r.IDRol
            JOIN Organizacion o ON u.IDOrganizacion = o.IDOrganizacion
            ORDER BY u.Nombre
        """)
        categorias = db.query_all("SELECT * FROM Categoria ORDER BY NombreCategoria")
        marcas = db.query_all("SELECT * FROM Marca ORDER BY NombreMarca")
        condiciones = db.query_all("SELECT * FROM Condicion ORDER BY NombreCondicion")
        lotes = db.query_all("SELECT * FROM Lote ORDER BY CodigoLote")
        tratamientos = db.query_all("SELECT * FROM Tratamiento ORDER BY NombreTratamiento")
        tipos_centro = db.query_all("SELECT * FROM TipoCentro ORDER BY Nombre")
        ubicaciones = db.query_all("SELECT * FROM Ubicacion ORDER BY Nombre")
        capacidades = db.query_all("SELECT * FROM Capacidad ORDER BY Capacidad")
        destinos = db.query_all("SELECT * FROM Destino ORDER BY Nombre")
        centros = db.query_all("""
            SELECT c.IDCentro, c.Nombre, c.Direccion, tc.Nombre as TipoCentro, u.Nombre as Ubicacion, cap.Capacidad
            FROM Centro c
            LEFT JOIN TipoCentro tc ON c.IDTipoCentro = tc.IDTipoCentro
            LEFT JOIN Ubicacion u ON c.IDUbicacion = u.IDUbicacion
            LEFT JOIN Capacidad cap ON c.IDCapacidad = cap.IDCapacidad
            ORDER BY c.Nombre
        """)

        payload = {
            "roles": roles,
            "organizaciones": organizaciones,
            "usuarios": usuarios,
            "categorias": categorias,
            "marcas": marcas,
            "condiciones": condiciones,
            "lotes": lotes,
            "tratamientos": tratamientos,
            "tiposCentro": tipos_centro,
            "ubicaciones": ubicaciones,
            "capacidades": capacidades,
            "destinos": destinos,
            "centros": centros
        }
        cache_set("catalogos:all", payload, ttl_seconds=60)
        return {
            "success": True,
            "cache": "MISS (Base de Datos Central)",
            "data": payload
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail={"success": False, "message": str(e)})

@router.get("/roles")
def get_roles():
    return {"success": True, "data": db.query_all("SELECT * FROM Rol")}

@router.get("/organizaciones")
def get_organizaciones():
    return {"success": True, "data": db.query_all("SELECT * FROM Organizacion")}

@router.get("/usuarios")
def get_usuarios():
    return {"success": True, "data": db.query_all("SELECT IDUsuario, Nombre, Correo FROM Usuario")}

@router.get("/categorias")
def get_categorias():
    return {"success": True, "data": db.query_all("SELECT * FROM Categoria")}

@router.get("/marcas")
def get_marcas():
    return {"success": True, "data": db.query_all("SELECT * FROM Marca")}

@router.get("/condiciones")
def get_condiciones():
    return {"success": True, "data": db.query_all("SELECT * FROM Condicion")}

@router.get("/lotes")
def get_lotes():
    return {"success": True, "data": db.query_all("SELECT * FROM Lote")}

@router.get("/tratamientos")
def get_tratamientos():
    return {"success": True, "data": db.query_all("SELECT * FROM Tratamiento")}

