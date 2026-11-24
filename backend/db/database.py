import os
import sqlite3
from typing import Any, List, Optional, Dict
from urllib.parse import urlparse

DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "ecoraee.db"))
SCHEMA_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "schema.sql"))
SEEDS_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "seeds.sql"))

DATABASE_URL = os.getenv("DATABASE_URL", "")

def get_db_type() -> str:
    if DATABASE_URL.startswith("postgres://") or DATABASE_URL.startswith("postgresql://"):
        return "postgres"
    elif DATABASE_URL.startswith("mysql://"):
        return "mysql"
    return "sqlite"

def get_connection():
    db_type = get_db_type()
    if db_type == "postgres":
        import psycopg2
        import psycopg2.extras
        conn = psycopg2.connect(DATABASE_URL)
        return conn
    elif db_type == "mysql":
        import pymysql
        import pymysql.cursors
        url = urlparse(DATABASE_URL)
        conn = pymysql.connect(
            host=url.hostname,
            port=url.port or 3306,
            user=url.username,
            password=url.password,
            database=url.path.lstrip("/"),
            cursorclass=pymysql.cursors.DictCursor,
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
    except Exception as e:
        print(f"Error registrando auditoría: {e}")
