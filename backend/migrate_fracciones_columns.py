"""
Migración: agrega columnas faltantes a la tabla fracciones.
Ejecutar desde la carpeta backend: python migrate_fracciones_columns.py
"""
import sqlite3
import os

# Misma lógica de ruta que config.py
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
    ('comision_administracion_cuotas', 'REAL'),
    ('comision_administracion_contado', 'REAL'),
    ('activo', 'INTEGER DEFAULT 1'),
    ('fecha_creacion', 'DATETIME'),
]


def migrate():
    if not os.path.exists(db_path):
        print(f"Base de datos no encontrada: {db_path}")
        return False

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    try:
        cursor.execute("PRAGMA table_info(fracciones)")
        existing = [info[1].lower() for info in cursor.fetchall()]

        for col_name, col_type in COLUMNS_TO_ADD:
            if col_name.lower() not in existing:
                print(f"Agregando columna 'fracciones.{col_name}'...")
                cursor.execute(f"ALTER TABLE fracciones ADD COLUMN {col_name} {col_type}")
                print(f"  OK: {col_name}")
            else:
                print(f"  Ya existe: {col_name}")

        conn.commit()
        print("Migración fracciones completada.")
        return True
    except Exception as e:
        print(f"Error: {e}")
        conn.rollback()
        return False
    finally:
        conn.close()


if __name__ == "__main__":
    migrate()
