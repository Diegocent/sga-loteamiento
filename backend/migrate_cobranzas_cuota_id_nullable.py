"""
Migración: permite NULL en cobranzas.cuota_id (para cobros de entrega/refuerzo).
En SQLite no se puede ALTER COLUMN; se recrea la tabla.
Ejecutar desde la carpeta backend: python migrate_cobranzas_cuota_id_nullable.py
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


def migrate():
    if not os.path.exists(db_path):
        print(f"Base de datos no encontrada: {db_path}")
        return False

    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA foreign_keys=OFF")
    cursor = conn.cursor()

    try:
        cursor.execute("PRAGMA table_info(cobranzas)")
        cols = cursor.fetchall()
        # (cid, name, type, notnull, dflt_value, pk)
        if not cols:
            print("Tabla cobranzas no encontrada.")
            return False

        # Crear definición: cuota_id debe ser nullable
        col_defs = []
        for c in cols:
            cid, name, typ, notnull, dflt, pk = c[0], c[1], c[2] or "TEXT", c[3], c[4], c[5]
            if name.lower() == 'cuota_id':
                col_defs.append(f'"{name}" INTEGER')
            else:
                nn = " NOT NULL" if notnull else ""
                pk_suffix = " PRIMARY KEY" if pk else ""
                col_defs.append(f'"{name}" {typ}{nn}{pk_suffix}')
        col_list = ", ".join(col_defs)
        names = [c[1] for c in cols]
        names_str = ", ".join(f'"{n}"' for n in names)

        cursor.execute(f"CREATE TABLE cobranzas_new ({col_list})")
        cursor.execute(f"INSERT INTO cobranzas_new ({names_str}) SELECT {names_str} FROM cobranzas")
        cursor.execute("DROP TABLE cobranzas")
        cursor.execute("ALTER TABLE cobranzas_new RENAME TO cobranzas")

        # Recrear índice único si existía
        cursor.execute("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='cobranzas'")
        # Los índices se borraron con DROP TABLE; recrear los que tenga la app
        try:
            cursor.execute("CREATE UNIQUE INDEX IF NOT EXISTS ix_cobranzas_numero_recibo ON cobranzas(numero_recibo)")
        except Exception:
            pass
        try:
            cursor.execute("CREATE UNIQUE INDEX IF NOT EXISTS ix_cobranzas_numero_factura ON cobranzas(numero_factura)")
        except Exception:
            pass

        conn.commit()
        conn.execute("PRAGMA foreign_keys=ON")
        print("Migración cobranzas (cuota_id nullable) completada.")
        return True
    except Exception as e:
        conn.rollback()
        conn.execute("PRAGMA foreign_keys=ON")
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        return False
    finally:
        conn.close()


if __name__ == "__main__":
    migrate()
