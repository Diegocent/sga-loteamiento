"""

Regulariza cobranzas existentes sin cuota_id: persiste tipo_cobranza (entrega/refuerzo)

y opcionalmente nuevo_saldo.



Ejecutar desde la carpeta backend:

  python backfill_cobranzas_saldo_tipo.py

  python backfill_cobranzas_saldo_tipo.py --rellenar-saldo

"""

import argparse

import os

import sys



basedir = os.path.dirname(os.path.abspath(__file__))

sys.path.insert(0, basedir)



from app import app  # noqa: E402

from models import Cobranza, db  # noqa: E402





def _norm(v):

    if v is None:

        return None

    s = str(v).strip().lower()

    return s if s else None





def main():

    parser = argparse.ArgumentParser()

    parser.add_argument(

        "--rellenar-saldo",

        action="store_true",

        help="Rellena nuevo_saldo NULL con saldo pendiente actual de la operación (por venta)",

    )

    args = parser.parse_args()



    from routes.cobranzas import _saldo_pendiente_operacion_venta  # noqa: E402



    with app.app_context():

        tipos_corregidos = 0

        saldos_rellenados = 0



        for cob in Cobranza.query.filter_by(anulado=False).order_by(Cobranza.id.asc()).all():

            if cob.cuota_id is not None:

                continue



            inferred = cob.inferir_tipo_cobranza()

            raw_norm = _norm(getattr(cob, "tipo_cobranza", None))



            if inferred != raw_norm:

                cob.tipo_cobranza = inferred

                tipos_corregidos += 1



            if args.rellenar_saldo and cob.nuevo_saldo is None and inferred in (

                "entrega",

                "refuerzo",

            ):

                if cob.venta_id:

                    ns = _saldo_pendiente_operacion_venta(int(cob.venta_id))

                    if ns is not None:

                        cob.nuevo_saldo = ns

                        saldos_rellenados += 1



        db.session.commit()

        print(f"Tipos actualizados en BD (entrega/refuerzo sin cuota): {tipos_corregidos}")

        if args.rellenar_saldo:

            print(f"Filas con nuevo_saldo rellenado: {saldos_rellenados}")

        else:

            print(

                "(Sin --rellenar-saldo: ejecute con --rellenar-saldo para grabar nuevo_saldo en BD.)"

            )





if __name__ == "__main__":

    main()


