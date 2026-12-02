import os
import sqlite3
from typing import Any, List, Optional, Dict
from urllib.parse import urlparse

BACKEND_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DB_PATH = os.getenv("SQLITE_PATH", os.path.join(BACKEND_ROOT, "ecoraee.db"))
SCHEMA_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "schema.sql"))
SEEDS_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "seeds.sql"))


def _load_env_file():
    """Carga variables desde .env si existe y no están definidas en el entorno."""
    env_candidates = [
        os.path.join(BACKEND_ROOT, ".env"),
        "/opt/ecoraee-backend/.env",
    ]
    for env_path in env_candidates:
        if os.path.isfile(env_path):
            try:
                with open(env_path, "r", encoding="utf-8") as f:
                    for raw_line in f:
                        line = raw_line.strip()
                        if not line or line.startswith("#") or "=" not in line:
                            continue
                        key, val = line.split("=", 1)
                        key = key.strip()
                        val = val.strip().strip('"').strip("'")
                        if key and key not in os.environ:
                            os.environ[key] = val
            except Exception as e:
                print(f"⚠️ No se pudo leer {env_path}: {e}")


_load_env_file()


def get_clean_env(name: str, default: str = "") -> str:
    val = os.getenv(name, default)
    if val is None:
        return default
    return val.strip().strip('"').strip("'")


def get_database_url() -> str:
    return get_clean_env("DATABASE_URL", "")


def get_db_type() -> str:
    db_url = get_database_url()
    if db_url.startswith("postgres://") or db_url.startswith("postgresql://"):
        return "postgres"
    elif db_url.startswith("mysql://"):
        return "mysql"
    return "sqlite"


def get_connection():
    db_type = get_db_type()
    db_url = get_database_url()
    if db_type == "postgres":
        import psycopg2
        import psycopg2.extras
        conn = psycopg2.connect(db_url)
        return conn
    elif db_type == "mysql":
        import pymysql
        import pymysql.cursors
        url = urlparse(db_url)
        conn = pymysql.connect(
            host=url.hostname,
            port=url.port or 3306,
            user=url.username,
            password=url.password,
            database=url.path.lstrip("/"),
            cursorclass=pymysql.cursors.DictCursor,
            connect_timeout=5,
            autocommit=False
        )
        return conn
    else:
        conn = sqlite3.connect(DB_PATH)
        conn.execute("PRAGMA foreign_keys = ON;")
        conn.execute("PRAGMA journal_mode = WAL;")
        conn.row_factory = sqlite3.Row
        return conn

def adapt_sql(sql: str, db_type: str) -> str:
    if db_type in ("postgres", "mysql"):
        # Convert SQLite datetime('now', 'localtime') to CURRENT_TIMESTAMP
        sql = sql.replace("datetime('now', 'localtime')", "CURRENT_TIMESTAMP")
        sql = sql.replace("datetime('now')", "CURRENT_TIMESTAMP")
        # Convert parameter placeholders from ? to %s
        sql = sql.replace("?", "%s")
    return sql

def init_db():
    db_type = get_db_type()
    if db_type == "sqlite":
        import uuid
        conn = get_connection()
        try:
            cursor = conn.cursor()
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='Dispositivo'")
            exists = cursor.fetchone()
            if not exists:
                print("📦 Inicializando esquema de base de datos EcoRAEE Cloud (SQLite)...")
                with open(SCHEMA_PATH, "r", encoding="utf-8") as f:
                    schema_sql = f.read()
                conn.executescript(schema_sql)
                print("✅ Esquema creado con éxito.")

                print("🌱 Cargando datos de prueba (seeds)...")
                with open(SEEDS_PATH, "r", encoding="utf-8") as f:
                    seeds_sql = f.read()
                conn.executescript(seeds_sql)
                print("✅ Datos de prueba insertados con éxito.")
                conn.commit()

            # Migración y retrocompatibilidad: Asegurar columnas UUID
            uuid_tables = [
                ("Dispositivo", "IDDispositivo"),
                ("Solicitud", "IDSolicitud"),
                ("Movimiento", "IDMovimiento"),
                ("EvaluacionTecnica", "IDEvaluacion"),
                ("Evidencia", "IDEvidencia")
            ]
            for tbl, pk_col in uuid_tables:
                cursor.execute(f"PRAGMA table_info({tbl})")
                cols = [r[1] for r in cursor.fetchall()]
                if "UUID" not in cols:
                    try:
                        cursor.execute(f"ALTER TABLE {tbl} ADD COLUMN UUID TEXT")
                        conn.commit()
                    except Exception as err:
                        pass
                
                # Backfill UUIDs para registros existentes que no tengan
                cursor.execute(f"SELECT {pk_col} FROM {tbl} WHERE UUID IS NULL OR UUID = ''")
                missing = cursor.fetchall()
                for row in missing:
                    pk_val = row[0]
                    cursor.execute(f"UPDATE {tbl} SET UUID = ? WHERE {pk_col} = ?", (str(uuid.uuid4()), pk_val))
                if missing:
                    conn.commit()

            # Asegurar columnas para algoritmo Dijkstra en Arista
            cursor.execute("PRAGMA table_info(Arista)")
            arista_cols = [r[1] for r in cursor.fetchall()]
            if "DistanciaKM" not in arista_cols:
                try:
                    cursor.execute("ALTER TABLE Arista ADD COLUMN DistanciaKM REAL DEFAULT 15.0")
                    conn.commit()
                except Exception:
                    pass
            if "CostoUnitario" not in arista_cols:
                try:
                    cursor.execute("ALTER TABLE Arista ADD COLUMN CostoUnitario REAL DEFAULT 2.5")
                    conn.commit()
                except Exception:
                    pass

        finally:
            conn.close()
    else:
        print(f"📡 Conectado a Amazon RDS ({db_type.upper()}). Base de datos configurada vía DATABASE_URL.")

def query_all(sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
    db_type = get_db_type()
    conn = get_connection()
    try:
        adapted_sql = adapt_sql(sql, db_type)
        if db_type == "postgres":
            import psycopg2.extras
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cursor:
                cursor.execute(adapted_sql, params)
                rows = cursor.fetchall()
                return [dict(row) for row in rows]
        elif db_type == "mysql":
            with conn.cursor() as cursor:
                cursor.execute(adapted_sql, params)
                rows = cursor.fetchall()
                return [dict(row) for row in rows]
        else:
            cursor = conn.cursor()
            cursor.execute(adapted_sql, params)
            rows = cursor.fetchall()
            return [dict(row) for row in rows]
    finally:
        conn.close()

def query_one(sql: str, params: tuple = ()) -> Optional[Dict[str, Any]]:
    db_type = get_db_type()
    conn = get_connection()
    try:
        adapted_sql = adapt_sql(sql, db_type)
        if db_type == "postgres":
            import psycopg2.extras
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cursor:
                cursor.execute(adapted_sql, params)
                row = cursor.fetchone()
                return dict(row) if row else None
        elif db_type == "mysql":
            with conn.cursor() as cursor:
                cursor.execute(adapted_sql, params)
                row = cursor.fetchone()
                return dict(row) if row else None
        else:
            cursor = conn.cursor()
            cursor.execute(adapted_sql, params)
            row = cursor.fetchone()
            return dict(row) if row else None
    finally:
        conn.close()

def execute(sql: str, params: tuple = ()) -> int:
    db_type = get_db_type()
    conn = get_connection()
    try:
        adapted_sql = adapt_sql(sql, db_type)
        if db_type == "postgres":
            with conn.cursor() as cursor:
                # If it's an INSERT without RETURNING, append RETURNING to get ID if needed
                is_insert = adapted_sql.strip().upper().startswith("INSERT")
                if is_insert and "RETURNING" not in adapted_sql.upper():
                    # Extract table name to guess ID column
                    words = adapted_sql.strip().split()
                    table_name = words[2].split("(")[0].strip()
                    pk_column = f"ID{table_name}"
                    adapted_sql += f" RETURNING {pk_column}"
                    cursor.execute(adapted_sql, params)
                    res = cursor.fetchone()
                    conn.commit()
                    return res[0] if res else 0
                else:
                    cursor.execute(adapted_sql, params)
                    conn.commit()
                    return cursor.rowcount
        elif db_type == "mysql":
            with conn.cursor() as cursor:
                cursor.execute(adapted_sql, params)
                conn.commit()
                return cursor.lastrowid
        else:
            cursor = conn.cursor()
            cursor.execute(adapted_sql, params)
            conn.commit()
            return cursor.lastrowid
    finally:
        conn.close()

def log_audit(user_id: Optional[int], table: str, action: str, detail: Optional[str] = ""):
    try:
        sql = """
            INSERT INTO Auditoria (IDUsuario, TablaAfectada, AccionRealizada, FechaHora, Detalle)
            VALUES (?, ?, ?, datetime('now', 'localtime'), ?)
        """
        execute(sql, (user_id or 1, table, action, detail or ""))
        # Invalidar caché en ElastiCache/Redis tras cualquier cambio en BD
        try:
            from services.cache_service import cache_invalidate
            cache_invalidate("dashboard:stats", "catalogos:all")
        except Exception:
            pass
    except Exception as e:
        print(f"Error registrando auditoría: {e}")


def get_db_diagnostics() -> Dict[str, Any]:
    """Ejecuta una consulta en vivo a la BD activa para verificar RDS vs SQLite y conteos reales."""
    db_type = get_db_type()
    db_url = get_database_url()
    host = "local (ecoraee.db)"
    database_name = "ecoraee.db"

    if db_type in ("mysql", "postgres") and db_url:
        parsed = urlparse(db_url)
        host = f"{parsed.hostname}:{parsed.port or (3306 if db_type == 'mysql' else 5432)}"
        database_name = parsed.path.lstrip("/")

    result: Dict[str, Any] = {
        "engine": db_type,
        "is_rds": db_type in ("mysql", "postgres"),
        "host": host,
        "database_name": database_name,
        "connected": False,
        "counts": {},
        "last_audit": None,
        "error": None,
    }

    try:
        counts = {}
        for tbl in ("Dispositivo", "Solicitud", "EvaluacionTecnica", "Evidencia", "Alerta", "Auditoria"):
            row = query_one(f"SELECT COUNT(*) as total FROM {tbl}")
            counts[tbl] = int(row["total"]) if row and row.get("total") is not None else 0

        last_audit = query_one(
            """
            SELECT IDAuditoria, TablaAfectada, AccionRealizada, FechaHora, Detalle
            FROM Auditoria
            ORDER BY IDAuditoria DESC
            LIMIT 1
            """
        )
        if last_audit and last_audit.get("FechaHora") is not None:
            last_audit["FechaHora"] = str(last_audit["FechaHora"])

        result["connected"] = True
        result["counts"] = counts
        result["last_audit"] = last_audit
    except Exception as e:
        result["connected"] = False
        result["error"] = str(e)

    return result
