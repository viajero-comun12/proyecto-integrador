import os
import sys
import sqlite3
import argparse
from typing import List, Dict, Any

# Ensure backend path is importable
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "backend"))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

SQLITE_PATH = os.path.join(BACKEND_DIR, "ecoraee.db")

# Orden estricto de tablas respetando llaves foráneas (Foreign Key Dependency Order)
TABLE_ORDER = [
    "Rol",
    "Organizacion",
    "Usuario",
    "Auditoria",
    "TipoCentro",
    "Ubicacion",
    "Capacidad",
    "Destino",
    "Centro",
    "Nodo",
    "EscenarioRed",
    "Arista",
    "ResultadoFlujo",
    "Categoria",
    "Marca",
    "Condicion",
    "Lote",
    "Tratamiento",
    "Dispositivo",
    "Estado",
    "Solicitud",
    "Movimiento",
    "Recoleccion",
    "Recepcion",
    "EvaluacionTecnica",
    "Evidencia",
    "Inventario",
    "Alerta",
    "Indicador"
]

def migrate_to_postgres(pg_conn, sqlite_conn):
    print("🚀 Iniciando migración de datos hacia Amazon RDS PostgreSQL...")
    import psycopg2.extras
    sq_cur = sqlite_conn.cursor()
    pg_cur = pg_conn.cursor()

    # Desactivar temporalmente constraints o usar orden
    for table in TABLE_ORDER:
        sq_cur.execute(f"SELECT * FROM {table}")
        rows = sq_cur.fetchall()
        if not rows:
            print(f"  • {table}: 0 registros encontrados.")
            continue

        columns = [d[0] for d in sq_cur.description]
        col_names = ", ".join(columns)
        placeholders = ", ".join(["%s"] * len(columns))
        
        insert_sql = f"INSERT INTO {table} ({col_names}) VALUES ({placeholders}) ON CONFLICT DO NOTHING"
        
        row_values = [[row[col] for col in columns] for row in rows]
        psycopg2.extras.execute_batch(pg_cur, insert_sql, row_values)
        print(f"  ✅ {table}: {len(rows)} registros migrados a RDS PostgreSQL.")

    pg_conn.commit()
    print("🎉 Migración a RDS PostgreSQL completada exitosamente!")

def migrate_to_mysql(my_conn, sqlite_conn):
    print("🚀 Iniciando migración de datos hacia Amazon RDS MySQL...")
    sq_cur = sqlite_conn.cursor()
    my_cur = my_conn.cursor()

    my_cur.execute("SET FOREIGN_KEY_CHECKS = 0;")
    for table in TABLE_ORDER:
        sq_cur.execute(f"SELECT * FROM {table}")
        rows = sq_cur.fetchall()
        if not rows:
            print(f"  • {table}: 0 registros.")
            continue

        columns = [d[0] for d in sq_cur.description]
        col_names = ", ".join([f"`{c}`" for c in columns])
        placeholders = ", ".join(["%s"] * len(columns))

        insert_sql = f"INSERT IGNORE INTO `{table}` ({col_names}) VALUES ({placeholders})"
        row_values = [[row[col] for col in columns] for row in rows]
        my_cur.executemany(insert_sql, row_values)
        print(f"  ✅ {table}: {len(rows)} registros migrados a RDS MySQL.")

    my_cur.execute("SET FOREIGN_KEY_CHECKS = 1;")
    my_conn.commit()
    print("🎉 Migración a RDS MySQL completada exitosamente!")

def main():
    parser = argparse.ArgumentParser(description="Migrador de EcoRAEE Cloud desde SQLite local a Amazon RDS")
    parser.add_argument("--url", help="DATABASE_URL de Amazon RDS (ej. postgresql://user:pass@host:5432/db o mysql://...)")
    args = parser.parse_args()

    db_url = args.url or os.getenv("DATABASE_URL")
    if not db_url:
        print("❌ Error: Debe especificar --url o definir la variable de entorno DATABASE_URL.")
        print("Ejemplo: python migrate_to_rds.py --url postgresql://postgres:TuPassword@ecoraee-db.cxxxx.us-east-1.rds.amazonaws.com:5432/ecoraee")
        sys.exit(1)

    if not os.path.exists(SQLITE_PATH):
        print(f"❌ Error: No se encontró la base de datos local en {SQLITE_PATH}")
        sys.exit(1)

    sqlite_conn = sqlite3.connect(SQLITE_PATH)
    sqlite_conn.row_factory = sqlite3.Row

    if db_url.startswith("postgres://") or db_url.startswith("postgresql://"):
        import psycopg2
        pg_conn = psycopg2.connect(db_url)
        try:
            migrate_to_postgres(pg_conn, sqlite_conn)
        finally:
            pg_conn.close()
    elif db_url.startswith("mysql://"):
        import pymysql
        from urllib.parse import urlparse
        u = urlparse(db_url)
        my_conn = pymysql.connect(
            host=u.hostname,
            port=u.port or 3306,
            user=u.username,
            password=u.password,
            database=u.path.lstrip("/"),
            autocommit=False
        )
        try:
            migrate_to_mysql(my_conn, sqlite_conn)
        finally:
            my_conn.close()
    else:
        print(f"❌ Tipo de base de datos no soportado en URL: {db_url}")

if __name__ == "__main__":
    main()
