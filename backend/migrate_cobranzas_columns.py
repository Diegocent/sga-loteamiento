"""
Migración: agrega columnas faltantes a la tabla cobranzas.
Ejecutar desde la carpeta backend: python migrate_cobranzas_columns.py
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
    ('venta_id', 'INTEGER'),
    ('tipo_cobranza', 'TEXT DEFAULT "cuota"'),
    ('comision_administrativa', 'REAL DEFAULT 0'),
    ('numero_factura', 'VARCHAR(100)'),
    ('descuento_capital', 'REAL DEFAULT 0'),
    ('descuento_interes', 'REAL DEFAULT 0'),
    ('subtotal', 'REAL'),
    ('iva_cobrado', 'REAL DEFAULT 0'),
    ('interes_cobrado', 'REAL DEFAULT 0'),
    ('otros_cargos', 'REAL DEFAULT 0'),
    ('anulado', 'INTEGER DEFAULT 0'),
    ('fecha_anulacion', 'DATETIME'),
    ('usuario_anula_id', 'INTEGER'),
    ('desglose_cuotas_json', 'TEXT'),
]


def migrate():
    if not os.path.exists(db_path):
        print(f"Base de datos no encontrada: {db_path}")
        return False

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    try:
        cursor.execute("PRAGMA table_info(cobranzas)")
        existing = [info[1].lower() for info in cursor.fetchall()]

        for col_name, col_type in COLUMNS_TO_ADD:
            if col_name.lower() not in existing:
                print(f"Agregando columna 'cobranzas.{col_name}'...")
                cursor.execute(f"ALTER TABLE cobranzas ADD COLUMN {col_name} {col_type}")
                print(f"  OK: {col_name}")
            else:
                print(f"  Ya existe: {col_name}")

        conn.commit()
        print("Migración cobranzas completada.")
        return True
    except Exception as e:
        print(f"Error: {e}")
        conn.rollback()
        return False
    finally:
        conn.close()


if __name__ == "__main__":
    migrate()
