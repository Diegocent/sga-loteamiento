# -*- coding: utf-8 -*-
"""
Migraciones SQLite idempotentes, con registro en app_schema_migrations.

Se ejecutan al arrancar el backend (create_app) para instalaciones Tauri y
actualizaciones de versión sin pasos manuales. PostgreSQL no usa este módulo.

Añadir una migración nueva: definir una función y agregarla al final de MIGRATIONS
con un nombre único que no se reutilice nunca.
"""
from __future__ import annotations

import logging
import os
import sqlite3
from collections.abc import Callable
from datetime import datetime

log = logging.getLogger(__name__)

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

FRACCIONES_COLUMNAS: list[tuple[str, str]] = [
    ("numero", "TEXT"),
    ("nombre", "TEXT"),
    ("distrito", "TEXT"),
    ("departamento", "TEXT"),
    ("numero_finca", "TEXT"),
    ("numero_padron", "TEXT"),
    ("cantidad_manzanas", "INTEGER"),
    ("cantidad_lotes", "INTEGER"),
    ("superficie_lotes", "REAL"),
    ("superficie_calles", "REAL"),
    ("superficie_plaza", "REAL"),
    ("resolucion_municipal", "TEXT"),
    ("fecha_resolucion", "DATE"),
    ("propietarios", "TEXT"),
    ("comision_administracion", "REAL"),
    ("comision_administracion_cuotas", "REAL"),
    ("comision_administracion_contado", "REAL"),
    ("comision_venta", "REAL"),
    ("cuotas_comision", "TEXT"),
    ("notas", "TEXT"),
    ("activo", "INTEGER DEFAULT 1"),
    ("fecha_creacion", "DATETIME"),
]

LOTES_COLUMNAS: list[tuple[str, str]] = [
    ("manzana_id", "INTEGER"),
    ("numero", "INTEGER"),
    ("cuenta_catastral", "TEXT"),
    ("precio", "REAL DEFAULT 0"),
    ("estado", "TEXT DEFAULT 'Libre'"),
    ("frente", "REAL"),
    ("fondo", "REAL"),
    ("lado_a", "REAL"),
    ("lado_b", "REAL"),
    ("lado_x", "REAL"),
    ("lindero_norte", "TEXT"),
    ("lindero_sur", "TEXT"),
    ("lindero_este", "TEXT"),
    ("lindero_oeste", "TEXT"),
    ("notas", "TEXT"),
    ("fecha_creacion", "DATETIME"),
]

VENTAS_COLUMNAS: list[tuple[str, str]] = [
    ("cantidad_refuerzos", "INTEGER DEFAULT 0"),
    ("monto_entrega", "REAL DEFAULT 0"),
    ("descuento_monto", "REAL DEFAULT 0"),
    ("anticipo", "REAL DEFAULT 0"),
    ("refuerzo", "REAL DEFAULT 0"),
    ("fecha_entrega", "DATE"),
    ("fecha_primer_refuerzo", "DATE"),
    ("iva_porcentaje", "INTEGER DEFAULT 5"),
    ("precio_neto", "REAL"),
    ("forma_pago", "VARCHAR(20) DEFAULT 'Credito'"),
    ("plan_comision_id", "INTEGER"),
    ("comision_porcentaje", "REAL"),
    ("importe_comision", "REAL"),
    ("cuotas_comision", "VARCHAR(100)"),
    ("tipo_libreta", "VARCHAR(50) DEFAULT 'Individual'"),
    ("cobrar_interes", "INTEGER DEFAULT 1"),
    ("porcentaje_interes", "REAL DEFAULT 0"),
    ("iva_interes", "INTEGER DEFAULT 1"),
    ("cantidad_cuotas", "INTEGER DEFAULT 1"),
    ("fecha_inicio", "DATE"),
    ("dia_vencimiento", "INTEGER DEFAULT 10"),
    ("usuario_registra_id", "INTEGER"),
    ("numero_ventas_lote", "INTEGER DEFAULT 1"),
    ("estado", "VARCHAR(50) DEFAULT 'Reserva'"),
    ("fecha_creacion", "DATETIME"),
    ("numero_factura", "VARCHAR(100)"),
    ("numero_contrato", "VARCHAR(100)"),
]

COBRANZAS_COLUMNAS: list[tuple[str, str]] = [
    ("venta_id", "INTEGER"),
    ("tipo_cobranza", "TEXT DEFAULT 'cuota'"),
    ("comision_administrativa", "REAL DEFAULT 0"),
    ("numero_factura", "VARCHAR(100)"),
    ("descuento_capital", "REAL DEFAULT 0"),
    ("descuento_interes", "REAL DEFAULT 0"),
    ("subtotal", "REAL"),
    ("iva_cobrado", "REAL DEFAULT 0"),
    ("interes_cobrado", "REAL DEFAULT 0"),
    ("otros_cargos", "REAL DEFAULT 0"),
    ("anulado", "INTEGER DEFAULT 0"),
    ("fecha_anulacion", "DATETIME"),
    ("usuario_anula_id", "INTEGER"),
    ("desglose_cuotas_json", "TEXT"),
]


def sqlite_db_path_from_uri(uri: str) -> str | None:
    if not uri or not uri.startswith("sqlite:///"):
        return None
    rest = uri[len("sqlite:///") :]
    low = rest.lower()
    if low.startswith(":memory") or "mode=memory" in low:
        return None
    path = rest.replace("/", os.sep)
    if path.startswith("\\\\?\\"):
        path = path[4:]
    if not os.path.isabs(path):
        path = os.path.join(BACKEND_DIR, path)
    return path


def _existing_columns(cursor: sqlite3.Cursor, table: str) -> set[str]:
    cursor.execute(f"PRAGMA table_info({table})")
    return {row[1].lower() for row in cursor.fetchall()}


def _table_exists(cursor: sqlite3.Cursor, table: str) -> bool:
    cursor.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name=? LIMIT 1",
        (table,),
    )
    return cursor.fetchone() is not None


def _ensure_columns(
    conn: sqlite3.Connection,
    table: str,
    definitions: list[tuple[str, str]],
) -> int:
    cur = conn.cursor()
    if not _table_exists(cur, table):
        return 0
    existing = _existing_columns(cur, table)
    added = 0
    for col_name, col_sql in definitions:
        key = col_name.lower()
        if key in existing:
            continue
        cur.execute(f'ALTER TABLE "{table}" ADD COLUMN "{col_name}" {col_sql}')
        added += 1
        existing.add(key)
    return added


def _migration_table_sql() -> str:
    return """
    CREATE TABLE IF NOT EXISTS app_schema_migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name VARCHAR(255) NOT NULL UNIQUE,
        applied_at DATETIME NOT NULL DEFAULT (datetime('now'))
    )
    """


def _applied_names(conn: sqlite3.Connection) -> set[str]:
    cur = conn.cursor()
    if not _table_exists(cur, "app_schema_migrations"):
        return set()
    cur.execute("SELECT name FROM app_schema_migrations")
    return {row[0] for row in cur.fetchall()}


def _mark_applied(conn: sqlite3.Connection, name: str) -> None:
    conn.execute(
        "INSERT INTO app_schema_migrations (name, applied_at) VALUES (?, ?)",
        (name, datetime.utcnow().isoformat(sep=" ", timespec="seconds")),
    )


def mig_usuarios_cedula(conn: sqlite3.Connection) -> None:
    _ensure_columns(conn, "usuarios", [("cedula", "TEXT")])
    conn.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_cedula ON usuarios(cedula) "
        "WHERE cedula IS NOT NULL AND trim(cedula) != ''"
    )


def mig_catalogo_fracciones_lotes(conn: sqlite3.Connection) -> None:
    _ensure_columns(conn, "fracciones", FRACCIONES_COLUMNAS)
    _ensure_columns(conn, "lotes", LOTES_COLUMNAS)
    conn.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_lotes_manzana_numero "
        "ON lotes(manzana_id, numero)"
    )


def mig_clientes_ciudad_titulo(conn: sqlite3.Connection) -> None:
    _ensure_columns(
        conn,
        "clientes",
        [
            ("ciudad", "VARCHAR(100)"),
            ("titulo", "VARCHAR(100)"),
        ],
    )


def mig_ventas_columnas(conn: sqlite3.Connection) -> None:
    _ensure_columns(conn, "ventas", VENTAS_COLUMNAS)


def mig_cuotas_concepto_fecha(conn: sqlite3.Connection) -> None:
    _ensure_columns(
        conn,
        "cuotas",
        [
            ("concepto", "VARCHAR(255)"),
            ("fecha_creacion", "DATETIME"),
        ],
    )


def mig_cobranzas_columnas(conn: sqlite3.Connection) -> None:
    _ensure_columns(conn, "cobranzas", COBRANZAS_COLUMNAS)


def mig_cuotas_dedupe_unique(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    if not _table_exists(cur, "cuotas"):
        return
    cur.execute(
        """
        DELETE FROM cuotas
        WHERE id IN (
            SELECT c1.id FROM cuotas c1
            INNER JOIN cuotas c2
              ON c1.venta_id = c2.venta_id
             AND c1.numero_cuota = c2.numero_cuota
             AND c1.id > c2.id
        )
        """
    )
    cur.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS uq_cuota_venta_numero "
        "ON cuotas(venta_id, numero_cuota)"
    )


def _cobranzas_cuota_id_not_null(cur: sqlite3.Cursor) -> bool:
    if not _table_exists(cur, "cobranzas"):
        return False
    cur.execute("PRAGMA table_info(cobranzas)")
    for row in cur.fetchall():
        if str(row[1]).lower() == "cuota_id":
            return int(row[3]) == 1
    return False


def mig_cobranzas_cuota_id_nullable(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    if not _cobranzas_cuota_id_not_null(cur):
        return
    conn.execute("PRAGMA foreign_keys=OFF")
    try:
        cur.execute("PRAGMA table_info(cobranzas)")
        cols = cur.fetchall()
        if not cols:
            return
        col_defs = []
        for c in cols:
            cid, name, typ, notnull, dflt, pk = c[0], c[1], c[2] or "TEXT", c[3], c[4], c[5]
            if str(name).lower() == "cuota_id":
                col_defs.append(f'"{name}" INTEGER')
            else:
                nn = " NOT NULL" if notnull else ""
                pk_suffix = " PRIMARY KEY" if pk else ""
                col_defs.append(f'"{name}" {typ}{nn}{pk_suffix}')
        col_list = ", ".join(col_defs)
        names = [c[1] for c in cols]
        names_str = ", ".join(f'"{n}"' for n in names)
        cur.execute(f"CREATE TABLE cobranzas_new ({col_list})")
        cur.execute(
            f"INSERT INTO cobranzas_new ({names_str}) SELECT {names_str} FROM cobranzas"
        )
        cur.execute("DROP TABLE cobranzas")
        cur.execute("ALTER TABLE cobranzas_new RENAME TO cobranzas")
    finally:
        conn.execute("PRAGMA foreign_keys=ON")


def mig_indices_cobranzas(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    if not _table_exists(cur, "cobranzas"):
        return
    cur.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS ix_cobranzas_numero_recibo "
        "ON cobranzas(numero_recibo)"
    )
    cur.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS ix_cobranzas_numero_factura "
        "ON cobranzas(numero_factura) WHERE numero_factura IS NOT NULL "
        "AND trim(numero_factura) != ''"
    )


def mig_intereses_tabla_y_semilla(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS intereses (
            id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
            porcentaje FLOAT NOT NULL,
            descripcion VARCHAR(100),
            activo BOOLEAN,
            fecha_creacion DATETIME,
            UNIQUE (porcentaje)
        )
        """
    )
    cur.execute("SELECT COUNT(*) FROM intereses")
    if cur.fetchone()[0] == 0:
        for pct, desc in ((3.0, "3%"), (5.0, "5%"), (10.0, "10%")):
            cur.execute(
                "INSERT OR IGNORE INTO intereses (porcentaje, descripcion, activo, fecha_creacion) "
                "VALUES (?, ?, 1, ?)",
                (pct, desc, datetime.utcnow()),
            )


def _clientes_telefono_movil_not_null(cur: sqlite3.Cursor) -> bool:
    if not _table_exists(cur, "clientes"):
        return False
    cur.execute("PRAGMA table_info(clientes)")
    for row in cur.fetchall():
        if str(row[1]).lower() == "telefono_movil":
            return int(row[3]) == 1
    return False


def mig_clientes_ruc(conn: sqlite3.Connection) -> None:
    _ensure_columns(
        conn,
        "clientes",
        [
            ("ruc", "VARCHAR(40)"),
        ],
    )


def mig_clientes_telefono_movil_nullable(conn: sqlite3.Connection) -> None:
    """SQLite: permite NULL en clientes.telefono_movil (direcciones/teléfonos opcionales)."""
    cur = conn.cursor()
    if not _clientes_telefono_movil_not_null(cur):
        return
    conn.execute("PRAGMA foreign_keys=OFF")
    try:
        cur.execute("PRAGMA table_info(clientes)")
        cols = cur.fetchall()
        if not cols:
            return
        col_defs = []
        for c in cols:
            cid, name, typ, notnull, dflt, pk = c[0], c[1], c[2] or "TEXT", c[3], c[4], c[5]
            if str(name).lower() == "telefono_movil":
                col_defs.append(f'"{name}" VARCHAR(20)')
            else:
                nn = " NOT NULL" if notnull else ""
                pk_suffix = " PRIMARY KEY" if pk else ""
                col_defs.append(f'"{name}" {typ}{nn}{pk_suffix}')
        col_list = ", ".join(col_defs)
        names = [c[1] for c in cols]
        names_str = ", ".join(f'"{n}"' for n in names)
        cur.execute(f"CREATE TABLE clientes_new ({col_list})")
        cur.execute(
            f"INSERT INTO clientes_new ({names_str}) SELECT {names_str} FROM clientes"
        )
        cur.execute("DROP TABLE clientes")
        cur.execute("ALTER TABLE clientes_new RENAME TO clientes")
    finally:
        conn.execute("PRAGMA foreign_keys=ON")


def mig_cobradores_tabla_y_oficina(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS cobradores (
            id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
            codigo VARCHAR(50),
            nombre VARCHAR(100) NOT NULL,
            cedula VARCHAR(20),
            direccion VARCHAR(255),
            telefono VARCHAR(20),
            iniciales VARCHAR(10),
            activo BOOLEAN,
            fecha_creacion DATETIME,
            UNIQUE (codigo),
            UNIQUE (cedula)
        )
        """
    )
    cur.execute("SELECT 1 FROM cobradores WHERE nombre = 'Oficina' LIMIT 1")
    if cur.fetchone() is None:
        cur.execute(
            "INSERT INTO cobradores (codigo, nombre, cedula, direccion, telefono, iniciales, activo, fecha_creacion) "
            "VALUES ('0', 'Oficina', '', '', '', 'OF', 1, ?)",
            (datetime.utcnow(),),
        )


# Orden fijo; no reordenar migraciones ya desplegadas (solo añadir al final).
MIGRATIONS: list[tuple[str, Callable[[sqlite3.Connection], None]]] = [
    ("usuarios_cedula_y_idx", mig_usuarios_cedula),
    ("catalogo_fracciones_lotes", mig_catalogo_fracciones_lotes),
    ("clientes_ciudad_titulo", mig_clientes_ciudad_titulo),
    ("ventas_columnas_comerciales", mig_ventas_columnas),
    ("cuotas_concepto_y_fecha_creacion", mig_cuotas_concepto_fecha),
    ("cobranzas_columnas_tesoreria", mig_cobranzas_columnas),
    ("cuotas_dedupe_indice_unico", mig_cuotas_dedupe_unique),
    ("cobranzas_cuota_id_nullable", mig_cobranzas_cuota_id_nullable),
    ("indices_cobranzas_recibo_factura", mig_indices_cobranzas),
    ("intereses_tabla_y_semilla", mig_intereses_tabla_y_semilla),
    ("cobradores_tabla_y_oficina", mig_cobradores_tabla_y_oficina),
    ("clientes_telefono_movil_nullable", mig_clientes_telefono_movil_nullable),
    ("clientes_ruc", mig_clientes_ruc),
]


def run_pending_sqlite_migrations(
    db_path: str,
    *,
    logger: logging.Logger | None = None,
) -> int:
    """
    Aplica migraciones pendientes. Devuelve cuántas migraciones nuevas se registraron.
    """
    lg = logger or log
    if not db_path or not os.path.isfile(db_path):
        lg.debug("sqlite_migrations: omitido (sin archivo %s)", db_path)
        return 0
    applied_new = 0
    conn = sqlite3.connect(db_path)
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        conn.execute(_migration_table_sql())
        conn.commit()
        names_done = _applied_names(conn)
        for name, fn in MIGRATIONS:
            if name in names_done:
                continue
            try:
                fn(conn)
                _mark_applied(conn, name)
                conn.commit()
                applied_new += 1
                lg.info("Migración SQLite aplicada: %s", name)
            except Exception as e:
                conn.rollback()
                lg.exception("Migración SQLite fallida: %s — %s", name, e)
                raise
        return applied_new
    finally:
        conn.close()


def run_pending_sqlite_migrations_from_uri(
    uri: str,
    *,
    logger: logging.Logger | None = None,
) -> int:
    p = sqlite_db_path_from_uri(uri)
    if not p:
        return 0
    return run_pending_sqlite_migrations(p, logger=logger)
