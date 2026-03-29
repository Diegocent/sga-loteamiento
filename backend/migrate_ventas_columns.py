"""
Migración: agrega columnas faltantes a la tabla ventas.
Ejecutar desde la carpeta backend: python migrate_ventas_columns.py
"""
import sqlite3
import os

basedir = os.path.abspath(os.path.dirname(__file__))
default_db = os.path.join(basedir, 'db.sqlite')
uri = os.getenv('DATABASE_URL', f'sqlite:///{default_db}')
if uri.startswith('sqlite:///'):
    db_path = uri.replace('sqlite:///', '').replace('\\\\?\\', '').replace('/', os.sep)
    if not os.path.isabs(db_path):
        db_path = os.path.join(basedir, db_path)
else:
    db_path = default_db

COLUMNS_TO_ADD = [
    ('cantidad_refuerzos', 'INTEGER DEFAULT 0'),
    ('monto_entrega', 'REAL DEFAULT 0'),
    ('descuento_monto', 'REAL DEFAULT 0'),
    ('anticipo', 'REAL DEFAULT 0'),
    ('refuerzo', 'REAL DEFAULT 0'),
    ('fecha_entrega', 'DATE'),
    ('fecha_primer_refuerzo', 'DATE'),
]


def migrate():
    if not os.path.exists(db_path):
        print(f"Base de datos no encontrada: {db_path}")
        return False

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    try:
        cursor.execute("PRAGMA table_info(ventas)")
        existing = [info[1].lower() for info in cursor.fetchall()]

        for col_name, col_type in COLUMNS_TO_ADD:
            if col_name.lower() not in existing:
                print(f"Agregando columna 'ventas.{col_name}'...")
                cursor.execute(f"ALTER TABLE ventas ADD COLUMN {col_name} {col_type}")
                print(f"  OK: {col_name}")
            else:
                print(f"  Ya existe: {col_name}")

        conn.commit()
        print("Migración ventas completada.")
        return True
    except Exception as e:
        print(f"Error: {e}")
        conn.rollback()
        return False
    finally:
        conn.close()


if __name__ == "__main__":
    migrate()
