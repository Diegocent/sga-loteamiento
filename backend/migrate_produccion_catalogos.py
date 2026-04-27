# -*- coding: utf-8 -*-
"""
CLI legacy: ejecuta el mismo pipeline que al arrancar el backend
(`utils.sqlite_migrations.run_pending_sqlite_migrations`).

Incluye catálogo fracciones/lotes y el resto de migraciones SQLite registradas.

IMPORTANTE: cerrar la aplicación antes de ejecutar para evitar bloqueos SQLite.

Uso (desde la carpeta `backend`):

  python migrate_produccion_catalogos.py

Con ruta explícita:

  python migrate_produccion_catalogos.py "D:\\datos\\db.sqlite"

Respeta DATABASE_URL si apunta a sqlite.
"""
from __future__ import annotations

import os
import sys

from utils.sqlite_migrations import (
    FRACCIONES_COLUMNAS,
    LOTES_COLUMNAS,
    run_pending_sqlite_migrations,
)

basedir = os.path.abspath(os.path.dirname(__file__))


def resolve_db_path() -> str:
    if len(sys.argv) > 1 and sys.argv[1].strip():
        p = os.path.abspath(sys.argv[1].strip().strip('"').strip("'"))
        return p
    uri = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(basedir, 'db.sqlite')}")
    if uri.startswith("sqlite:///"):
        db_path = uri.replace("sqlite:///", "").replace("\\\\?\\", "").replace("/", os.sep)
        if not os.path.isabs(db_path):
            db_path = os.path.join(basedir, db_path)
        return db_path
    raise SystemExit(
        "Esta migración solo aplica a SQLite. Defina DATABASE_URL=sqlite:///... "
        "o pase la ruta al archivo .sqlite como primer argumento."
    )


def main() -> int:
    db_path = resolve_db_path()
    print(f"Base de datos: {db_path}")
    if not os.path.isfile(db_path):
        print("ERROR: el archivo no existe.")
        return 1

    try:
        n = run_pending_sqlite_migrations(db_path)
        print(f"\nListo. Migraciones SQLite aplicadas en esta ejecución: {n}")
        return 0
    except Exception as e:
        print(f"\nERROR: {e}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
