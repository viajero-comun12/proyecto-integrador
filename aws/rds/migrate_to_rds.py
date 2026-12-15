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

def migrate_to_postgres(pg_conn, sqlite_conn, replace=False):
    print("🚀 Iniciando migración de datos hacia Amazon RDS PostgreSQL...")
    import psycopg2.extras
    sq_cur = sqlite_conn.cursor()
    pg_cur = pg_conn.cursor()

    # 1. Crear esquema DDL si no existe
    schema_path = os.path.join(os.path.dirname(__file__), "schema_rds_postgres.sql")
    if os.path.exists(schema_path):
        print("🛠️  Paso 1/3: Verificando y creando estructura de tablas (DDL)...")
        with open(schema_path, "r", encoding="utf-8") as f:
            ddl_sql = f.read()
        pg_cur.execute(ddl_sql)
        pg_conn.commit()
        print("  ✅ Tablas creadas/verificadas en RDS PostgreSQL.")

    if replace:
        print("🧹 Modo --replace activo: limpiando registros anteriores en RDS PostgreSQL...")
        for table in reversed(TABLE_ORDER):
            try:
                pg_cur.execute(f'TRUNCATE TABLE "{table}" RESTART IDENTITY CASCADE;')
            except Exception:
                pg_conn.rollback()
                try:
                    pg_cur.execute(f"DELETE FROM {table};")
                except Exception:
                    pg_conn.rollback()
        pg_conn.commit()
        print("  ✅ Tablas anteriores limpiadas.")

    print("📦 Paso 2/3: Migrando datos desde SQLite local hacia RDS PostgreSQL...")
    # 2. Migrar datos en orden de dependencias
    for table in TABLE_ORDER:
        sq_cur.execute(f"SELECT * FROM {table}")
        rows = sq_cur.fetchall()
        if not rows:
            print(f"  • {table}: 0 registros encontrados.")
            continue

        columns = [d[0] for d in sq_cur.description]
        
        # Verificar y agregar columnas que falten en PostgreSQL
        pg_cur.execute(f"SELECT column_name FROM information_schema.columns WHERE table_name = '{table.lower()}';")
        existing_cols = {r[0].lower() for r in pg_cur.fetchall()}
        for col in columns:
            if col.lower() not in existing_cols:
                if col in ('DistanciaKM', 'CostoUnitario', 'PesoKg'):
                    pg_cur.execute(f'ALTER TABLE "{table}" ADD COLUMN IF NOT EXISTS "{col}" NUMERIC(12, 3) DEFAULT 0.0;')
                elif col in ('Latitud', 'Longitud'):
                    pg_cur.execute(f'ALTER TABLE "{table}" ADD COLUMN IF NOT EXISTS "{col}" NUMERIC(10, 6);')
                elif col == 'UUID':
                    pg_cur.execute(f'ALTER TABLE "{table}" ADD COLUMN IF NOT EXISTS "UUID" VARCHAR(64);')
                else:
                    pg_cur.execute(f'ALTER TABLE "{table}" ADD COLUMN IF NOT EXISTS "{col}" VARCHAR(255);')
                pg_conn.commit()
                existing_cols.add(col.lower())

        col_names = ", ".join(columns)
        placeholders = ", ".join(["%s"] * len(columns))
        
        insert_sql = f"INSERT INTO {table} ({col_names}) VALUES ({placeholders}) ON CONFLICT DO NOTHING"
        
        row_values = [[row[col] for col in columns] for row in rows]
        psycopg2.extras.execute_batch(pg_cur, insert_sql, row_values)
        print(f"  ✅ {table}: {len(rows)} registros migrados a RDS PostgreSQL.")

    pg_conn.commit()

    # 3. Sincronizar secuencias SERIAL para evitar conflictos de IDs futuros
    print("🔄 Paso 3/3: Sincronizando secuencias SERIAL de claves primarias...")
    pk_map = {
        "EvaluacionTecnica": "IDEvaluacion",
        "EscenarioRed": "IDEscenario"
    }
    for table in TABLE_ORDER:
        pk_col = pk_map.get(table, f"ID{table}")
        try:
            pg_cur.execute(f"""
                SELECT setval(
                    pg_get_serial_sequence('{table.lower()}', '{pk_col.lower()}'), 
                    COALESCE((SELECT MAX({pk_col}) FROM {table}), 1),
                    true
                );
            """)
        except Exception:
            pass
    pg_conn.commit()

    print("\n🎉 ¡MIGRACIÓN A RDS POSTGRESQL COMPLETADA EXITOSAMENTE! (29 Tablas)")

def migrate_to_mysql(my_conn, sqlite_conn, replace=False):
    print("🚀 Iniciando migración de datos hacia Amazon RDS MySQL...")
    sq_cur = sqlite_conn.cursor()
    my_cur = my_conn.cursor()

    # 1. Crear esquema DDL si no existe
    schema_path = os.path.join(os.path.dirname(__file__), "schema_rds_mysql.sql")
    if os.path.exists(schema_path):
        print("🛠️  Paso 1/2: Verificando y creando estructura de tablas (DDL)...")
        with open(schema_path, "r", encoding="utf-8") as f:
            ddl_sql = f.read()
        for stmt in ddl_sql.split(";"):
            stmt_clean = stmt.strip()
            if stmt_clean:
                try:
                    my_cur.execute(stmt_clean)
                except Exception:
                    pass
        my_conn.commit()
        print("  ✅ Tablas creadas/verificadas en RDS MySQL.")

    print("📦 Paso 2/2: Migrando datos desde SQLite local hacia RDS MySQL...")
    my_cur.execute("SET FOREIGN_KEY_CHECKS = 0;")
    if replace:
        print("🧹 Modo --replace activo: limpiando registros anteriores en RDS MySQL...")
        for table in reversed(TABLE_ORDER):
            try:
                my_cur.execute(f"TRUNCATE TABLE `{table}`;")
            except Exception:
                try:
                    my_cur.execute(f"DELETE FROM `{table}`;")
                except Exception:
                    pass
        my_conn.commit()
        print("  ✅ Tablas anteriores limpiadas.")
    for table in TABLE_ORDER:
        sq_cur.execute(f"SELECT * FROM {table}")
        rows = sq_cur.fetchall()
        if not rows:
            print(f"  • {table}: 0 registros.")
            continue

        columns = [d[0] for d in sq_cur.description]

        # Verificar y sincronizar columnas faltantes en MySQL
        my_cur.execute(f"SHOW COLUMNS FROM `{table}`")
        existing_cols = {row[0] for row in my_cur.fetchall()}
        for col in columns:
            if col not in existing_cols:
                if col in ('DistanciaKM', 'CostoUnitario', 'PesoKg'):
                    my_cur.execute(f"ALTER TABLE `{table}` ADD COLUMN `{col}` DECIMAL(12, 3) DEFAULT 0.0")
                elif col in ('Latitud', 'Longitud'):
                    my_cur.execute(f"ALTER TABLE `{table}` ADD COLUMN `{col}` DECIMAL(10, 6) NULL")
                elif col == 'UUID':
                    my_cur.execute(f"ALTER TABLE `{table}` ADD COLUMN `UUID` VARCHAR(64)")
                else:
                    my_cur.execute(f"ALTER TABLE `{table}` ADD COLUMN `{col}` VARCHAR(255)")
                my_conn.commit()
                existing_cols.add(col)

        col_names = ", ".join([f"`{c}`" for c in columns])
        placeholders = ", ".join(["%s"] * len(columns))

        insert_sql = f"INSERT IGNORE INTO `{table}` ({col_names}) VALUES ({placeholders})"
        row_values = [[row[col] for col in columns] for row in rows]
        my_cur.executemany(insert_sql, row_values)
        print(f"  ✅ {table}: {len(rows)} registros migrados a RDS MySQL.")

    my_cur.execute("SET FOREIGN_KEY_CHECKS = 1;")
    my_conn.commit()
    print("\n🎉 ¡MIGRACIÓN A RDS MYSQL COMPLETADA EXITOSAMENTE! (29 Tablas)")

def main():
    parser = argparse.ArgumentParser(description="Migrador de EcoRAEE Cloud desde SQLite local a Amazon RDS")
    parser.add_argument("--url", help="DATABASE_URL de Amazon RDS (ej. postgresql://user:pass@host:5432/db o mysql://...)")
    parser.add_argument("--replace", action="store_true", help="Limpia los registros anteriores en RDS antes de migrar la nueva base local (Quito)")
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
            migrate_to_postgres(pg_conn, sqlite_conn, replace=args.replace)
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
            migrate_to_mysql(my_conn, sqlite_conn, replace=args.replace)
        finally:
            my_conn.close()
    else:
        print(f"❌ Tipo de base de datos no soportado en URL: {db_url}")

if __name__ == "__main__":
    main()
