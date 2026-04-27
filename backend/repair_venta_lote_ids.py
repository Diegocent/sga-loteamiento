"""
Alinea ventas.lote_id con el catálogo usando numero_venta (fracción-manzana-lote y sufijo opcional).

Útil cuando hay datos importados o IDs desfasados: el listado de lotes y cobranzas
quedan coherentes con el mismo lote físico.

Uso (desde la carpeta backend, con el mismo .env / BD que la app):

  python repair_venta_lote_ids.py --dry-run   # solo lista cambios
  python repair_venta_lote_ids.py               # aplica y hace commit

Tauri (misma BD que el ejecutable), PowerShell:

  $env:TAURI_APP_RESOURCE_DIR="C:\\ruta\\recursos-de-la-app"
  python repair_venta_lote_ids.py --dry-run
"""
from __future__ import annotations

import argparse
import os
import sys

# Asegurar imports desde carpeta backend
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import app  # noqa: E402
from models import db, Fraccion, Manzana, Lote, Venta  # noqa: E402
from routes.catalogos import (  # noqa: E402
    _manzana_equiv,
    _norm_fraccion_seg,
    _norm_numero_lote_seg,
    _partes_numero_venta,
)


def _resolver_lote_id_desde_numero_venta(numero_venta):
    p = _partes_numero_venta(numero_venta)
    if not p:
        return None, "numero_venta inválido o formato sin 3+ tramos (fracción-manzana-lote)"
    fr_n, mz_v, ln_n = p
    frac = None
    for f in Fraccion.query.all():
        try:
            if _norm_fraccion_seg(f.numero) == fr_n:
                frac = f
                break
        except Exception:
            continue
    if not frac:
        return None, f"sin fracción para clave {fr_n!r}"
    manzana_obj = None
    for m in Manzana.query.filter_by(fraccion_id=frac.id).all():
        if _manzana_equiv(m.numero, mz_v):
            if manzana_obj is not None:
                return None, f"manzana ambigua en fracción {fr_n!r} para {mz_v!r}"
            manzana_obj = m
    if not manzana_obj:
        return None, f"sin manzana {mz_v!r} en fracción {fr_n!r}"
    lote_obj = None
    for lt in Lote.query.filter_by(manzana_id=manzana_obj.id).all():
        try:
            if _norm_numero_lote_seg(lt.numero) == ln_n:
                if lote_obj is not None:
                    return None, f"lote duplicado manzana {manzana_obj.id} número {ln_n!r}"
                lote_obj = lt
        except Exception:
            continue
    if not lote_obj:
        return None, f"sin lote {ln_n!r} en manzana id={manzana_obj.id}"
    return lote_obj.id, None


def main():
    parser = argparse.ArgumentParser(description="Reparar ventas.lote_id desde numero_venta")
    parser.add_argument("--dry-run", action="store_true", help="No escribe en la BD")
    args = parser.parse_args()

    with app.app_context():
        ventas = Venta.query.order_by(Venta.id.asc()).all()
        cambios = 0
        errores = 0
        for v in ventas:
            nuevo_id, err = _resolver_lote_id_desde_numero_venta(v.numero_venta)
            if err:
                errores += 1
                print(f"[omitir] venta id={v.id} {v.numero_venta!r}: {err}")
                continue
            if nuevo_id is None:
                continue
            if int(v.lote_id) == int(nuevo_id):
                continue
            print(
                f"{'[dry-run] ' if args.dry_run else ''}venta id={v.id} "
                f"{v.numero_venta!r}: lote_id {v.lote_id} -> {nuevo_id}"
            )
            cambios += 1
            if not args.dry_run:
                v.lote_id = nuevo_id
                db.session.add(v)
        if not args.dry_run and cambios:
            db.session.commit()
            print(f"Commit: {cambios} venta(s) actualizada(s).")
        elif args.dry_run and cambios:
            print(f"Dry-run: {cambios} venta(s) se actualizarían.")
        if errores:
            print(f"Avisos / omitidas: {errores}")


if __name__ == "__main__":
    main()
