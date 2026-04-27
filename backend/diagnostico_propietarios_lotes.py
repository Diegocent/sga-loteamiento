"""
Diagnóstico: lista lotes con/sin ultimo_propietario (misma lógica que GET /api/catalogos/lotes).

Por defecto ignora TAURI_APP_RESOURCE_DIR para leer backend/db.sqlite del repo.
Para diagnosticar la BD que usa Tauri empaquetado, ejecutá en PowerShell:

  $env:TAURI_APP_RESOURCE_DIR="C:\\ruta\\a\\recursos"
  python diagnostico_propietarios_lotes.py --tauri-db

Uso:
  python diagnostico_propietarios_lotes.py
  python diagnostico_propietarios_lotes.py --tauri-db
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

parser = argparse.ArgumentParser()
parser.add_argument(
    "--tauri-db",
    action="store_true",
    help="No quitar TAURI_APP_RESOURCE_DIR (usar la misma BD que la app empaquetada)",
)
args = parser.parse_args()
if not args.tauri_db:
    os.environ.pop("TAURI_APP_RESOURCE_DIR", None)

from app import app  # noqa: E402
from models import Lote, Manzana  # noqa: E402
from sqlalchemy.orm import joinedload  # noqa: E402
from routes.catalogos import _build_prop_map_lotes, _lote_dict_con_propietario  # noqa: E402

with app.app_context():
    print(f"BD (resumen): {app.config.get('SQLALCHEMY_DATABASE_URI', '')[:80]}...")
    lotes = Lote.query.options(
        joinedload(Lote.manzana).joinedload(Manzana.fraccion)
    ).all()
    pm = _build_prop_map_lotes(lotes)
    sin_nombre = []
    con_nombre = []
    for l in lotes:
        d = _lote_dict_con_propietario(l, pm)
        up = d.get("ultimo_propietario") or ""
        row = {
            "lote_id": l.id,
            "fraccion": d.get("fraccion"),
            "manzana": d.get("manzana"),
            "lote_num": d.get("lote"),
            "estado": d.get("estado"),
            "ultimo_propietario": d.get("ultimo_propietario"),
            "venta_id_map": (pm.get(l.id) or {}).get("venta_id"),
        }
        if up.strip():
            con_nombre.append(row)
        else:
            sin_nombre.append(row)
    print(
        f"Total lotes: {len(lotes)} | Con propietario: {len(con_nombre)} | Sin: {len(sin_nombre)}"
    )
    print("\n--- Primeros 12 SIN propietario ---")
    for r in sin_nombre[:12]:
        print(r)
    print("\n--- Primeros 8 CON propietario ---")
    for r in con_nombre[:8]:
        print(r)
