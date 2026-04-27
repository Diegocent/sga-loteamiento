# -*- coding: utf-8 -*-
"""
Importa fracciones, manzanas y lotes desde JSON de backup al esquema actual.

El formato de tus archivos (backup_fracciones.json, etc.) ya coincide casi
1:1 con los modelos; este script rellena columnas nuevas opcionales y
normaliza valores (p. ej. estado del lote: "libre" -> "Libre").

Uso (desde la carpeta backend, con la app y DATABASE_URL apuntando al sqlite):

  python import_backup_catalogo.py --dry-run \\
    "C:/Users/.../backup_fracciones.json" \\
    "C:/Users/.../backup_manzanas.json" \\
    "C:/Users/.../backup_lotes.json"

  python import_backup_catalogo.py \\
    "ruta/backup_fracciones.json" "ruta/backup_manzanas.json" "ruta/backup_lotes.json"

Modos:
  Por defecto: upsert por id (actualiza si existe, crea si no). Seguro si ya
  tienes ventas enlazadas a esos mismos ids de lote.

  --replace-catalog: borra todos los lotes, manzanas y fracciones y vuelve a
  cargar desde JSON (solo si NO hay ventas; si no, SQLite rechazará el DELETE).

  --dry-run: no escribe en la base; muestra resumen.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import date, datetime
from typing import Any

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from sqlalchemy import text

from app import create_app
from models import Fraccion, Lote, Manzana, Venta, db

ESTADO_LOTE = {
    "libre": "Libre",
    "vendido": "Vendido",
    "reserva": "Reserva",
    "reservado": "Reservado",
    "cancelado": "Cancelado",
    "recuperado": "Recuperado",
    "finalizado": "Finalizado",
    "escandaloso": "Escandaloso",
}


def _parse_dt(val: Any) -> datetime | None:
    if val is None or val == "":
        return None
    if isinstance(val, datetime):
        return val
    s = str(val).strip()
    if not s:
        return None
    s = s.replace("Z", "+00:00")
    if len(s) >= 19 and s[10] in " T":
        try:
            return datetime.fromisoformat(s[:19])
        except ValueError:
            pass
    try:
        return datetime.fromisoformat(s[:26])
    except ValueError:
        return datetime.utcnow()


def _parse_date(val: Any) -> date | None:
    if val is None or val == "":
        return None
    if isinstance(val, date) and not isinstance(val, datetime):
        return val
    if isinstance(val, datetime):
        return val.date()
    s = str(val)[:10]
    try:
        return datetime.strptime(s, "%Y-%m-%d").date()
    except ValueError:
        return None


def _norm_estado_lote(raw: Any) -> str:
    if raw is None or str(raw).strip() == "":
        return "Libre"
    k = str(raw).strip().lower()
    return ESTADO_LOTE.get(k, str(raw).strip())


def _boolish(v: Any) -> bool:
    if v is None:
        return True
    if isinstance(v, bool):
        return v
    return int(v) != 0


def _load_json(path: str) -> list[dict[str, Any]]:
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, list):
        raise ValueError(f"{path}: se esperaba un array JSON")
    return data


def _fraccion_from_row(row: dict[str, Any]) -> dict[str, Any]:
    com_adm = row.get("comision_administracion")
    return {
        "id": int(row["id"]),
        "numero": str(row.get("numero") or "").strip() or str(row["id"]),
        "nombre": str(row.get("nombre") or "Sin nombre").strip() or "Sin nombre",
        "distrito": row.get("distrito"),
        "departamento": row.get("departamento"),
        "numero_finca": row.get("numero_finca"),
        "numero_padron": row.get("numero_padron"),
        "cantidad_manzanas": row.get("cantidad_manzanas"),
        "cantidad_lotes": row.get("cantidad_lotes"),
        "superficie_lotes": row.get("superficie_lotes"),
        "superficie_calles": row.get("superficie_calles"),
        "superficie_plaza": row.get("superficie_plaza"),
        "resolucion_municipal": row.get("resolucion_municipal"),
        "fecha_resolucion": _parse_date(row.get("fecha_resolucion")),
        "propietarios": row.get("propietarios"),
        "comision_administracion": com_adm,
        "comision_administracion_cuotas": row.get("comision_administracion_cuotas"),
        "comision_administracion_contado": row.get("comision_administracion_contado"),
        "comision_venta": row.get("comision_venta"),
        "cuotas_comision": row.get("cuotas_comision") or "",
        "notas": row.get("notas") or "",
        "activo": _boolish(row.get("activo", True)),
        "fecha_creacion": _parse_dt(row.get("fecha_creacion")) or datetime.utcnow(),
    }


def _sqlite_bump_sequences() -> None:
    """Evita colisiones de id en inserciones posteriores sin id explícito."""
    if not str(db.engine.url).startswith("sqlite"):
        return
    for table in ("lotes", "manzanas", "fracciones"):
        db.session.execute(text(f"DELETE FROM sqlite_sequence WHERE name = :t"), {"t": table})
        db.session.execute(
            text(f"INSERT INTO sqlite_sequence (name, seq) SELECT :t, IFNULL(MAX(id), 0) FROM {table}"),
            {"t": table},
        )


def import_merge(fracciones: list[dict], manzanas: list[dict], lotes: list[dict], dry: bool) -> None:
    fid = {int(x["id"]) for x in fracciones}
    for m in manzanas:
        if int(m["fraccion_id"]) not in fid:
            raise ValueError(f"manzana id={m['id']}: fraccion_id={m['fraccion_id']} no está en el backup de fracciones")
    mid = {int(x["id"]) for x in manzanas}
    for lo in lotes:
        if int(lo["manzana_id"]) not in mid:
            raise ValueError(f"lote id={lo['id']}: manzana_id={lo['manzana_id']} no está en el backup de manzanas")

    if dry:
        print(f"[dry-run] fracciones={len(fracciones)} manzanas={len(manzanas)} lotes={len(lotes)}")
        return

    for row in fracciones:
        d = _fraccion_from_row(row)
        pk = d.pop("id")
        obj = Fraccion.query.get(pk)
        if obj:
            for k, v in d.items():
                setattr(obj, k, v)
        else:
            db.session.add(Fraccion(id=pk, **d))

    for row in manzanas:
        pk = int(row["id"])
        fraccion_id = int(row["fraccion_id"])
        numero = int(row["numero"])
        obj = Manzana.query.get(pk)
        if obj:
            obj.fraccion_id = fraccion_id
            obj.numero = numero
        else:
            db.session.add(Manzana(id=pk, fraccion_id=fraccion_id, numero=numero))

    for row in lotes:
        pk = int(row["id"])
        manzana_id = int(row["manzana_id"])
        precio = float(row.get("precio") or 0)
        obj = Lote.query.get(pk)
        fields = {
            "manzana_id": manzana_id,
            "numero": int(row["numero"]),
            "cuenta_catastral": row.get("cuenta_catastral"),
            "precio": precio,
            "estado": _norm_estado_lote(row.get("estado")),
            "frente": row.get("frente"),
            "fondo": row.get("fondo"),
            "lado_a": row.get("lado_a"),
            "lado_b": row.get("lado_b"),
            "lado_x": row.get("lado_x"),
            "lindero_norte": row.get("lindero_norte"),
            "lindero_sur": row.get("lindero_sur"),
            "lindero_este": row.get("lindero_este"),
            "lindero_oeste": row.get("lindero_oeste"),
            "notas": row.get("notas") or "",
            "fecha_creacion": _parse_dt(row.get("fecha_creacion")) or datetime.utcnow(),
        }
        if obj:
            for k, v in fields.items():
                setattr(obj, k, v)
        else:
            db.session.add(Lote(id=pk, **fields))

    db.session.commit()
    _sqlite_bump_sequences()
    db.session.commit()
    print(f"Listo: merge aplicado (fracciones={len(fracciones)}, manzanas={len(manzanas)}, lotes={len(lotes)}).")


def import_replace(fracciones: list[dict], manzanas: list[dict], lotes: list[dict], dry: bool) -> None:
    n_ventas = Venta.query.count()
    if n_ventas > 0:
        raise SystemExit(
            f"Hay {n_ventas} venta(s). No se puede --replace-catalog (FK desde ventas a lotes). "
            "Usa el modo merge por defecto o vacía ventas en una copia de la base."
        )
    if dry:
        print(f"[dry-run] --replace-catalog: borraría catálogo y cargaría {len(fracciones)}/{len(manzanas)}/{len(lotes)} filas.")
        return

    Lote.query.delete()
    Manzana.query.delete()
    Fraccion.query.delete()
    db.session.commit()
    import_merge(fracciones, manzanas, lotes, dry=False)


def main() -> int:
    p = argparse.ArgumentParser(description="Importar catálogo desde JSON de backup")
    p.add_argument("fracciones_json", help="Ruta a backup_fracciones.json")
    p.add_argument("manzanas_json", help="Ruta a backup_manzanas.json")
    p.add_argument("lotes_json", help="Ruta a backup_lotes.json")
    p.add_argument("--dry-run", action="store_true", help="Solo validar y mostrar conteos")
    p.add_argument(
        "--replace-catalog",
        action="store_true",
        help="Vaciar lotes/manzanas/fracciones y cargar desde JSON (solo si hay 0 ventas)",
    )
    args = p.parse_args()

    for path in (args.fracciones_json, args.manzanas_json, args.lotes_json):
        if not os.path.isfile(path):
            print(f"ERROR: no existe el archivo: {path}", file=sys.stderr)
            return 1

    fr = _load_json(args.fracciones_json)
    mz = _load_json(args.manzanas_json)
    lt = _load_json(args.lotes_json)

    app = create_app()
    with app.app_context():
        try:
            if args.replace_catalog:
                import_replace(fr, mz, lt, dry=args.dry_run)
            else:
                import_merge(fr, mz, lt, dry=args.dry_run)
        except Exception as e:
            db.session.rollback()
            print(f"ERROR: {e}", file=sys.stderr)
            import traceback

            traceback.print_exc()
            return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
