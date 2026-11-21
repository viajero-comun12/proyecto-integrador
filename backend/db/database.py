import sqlite3
import os
from typing import Any, List, Optional, Dict

DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "ecoraee.db"))
SCHEMA_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "schema.sql"))
SEEDS_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "seeds.sql"))

def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='Dispositivo'")
        exists = cursor.fetchone()
        if not exists:
            print("📦 Inicializando esquema de base de datos EcoRAEE Cloud (Python/FastAPI)...")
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
    finally:
        conn.close()

def query_all(sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(sql, params)
        rows = cursor.fetchall()
        return [dict(row) for row in rows]
    finally:
        conn.close()

def query_one(sql: str, params: tuple = ()) -> Optional[Dict[str, Any]]:
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(sql, params)
        row = cursor.fetchone()
        return dict(row) if row else None
    finally:
        conn.close()

def execute(sql: str, params: tuple = ()) -> int:
    conn = get_connection()
    try:
        cursor = conn.cursor()
        cursor.execute(sql, params)
        conn.commit()
        return cursor.lastrowid
    finally:
        conn.close()

def log_audit(user_id: Optional[int], table: str, action: str, detail: Optional[str] = ""):
    try:
        conn = get_connection()
        try:
            cursor = conn.cursor()
            cursor.execute(
                """
                INSERT INTO Auditoria (IDUsuario, TablaAfectada, AccionRealizada, FechaHora, Detalle)
                VALUES (?, ?, ?, datetime('now', 'localtime'), ?)
                """,
                (user_id or 1, table, action, detail or "")
            )
            conn.commit()
        finally:
            conn.close()
    except Exception as e:
        print(f"Error registrando auditoría: {e}")

