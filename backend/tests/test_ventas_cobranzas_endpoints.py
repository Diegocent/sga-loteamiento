from datetime import date

from models import Cliente, Cobranza, Cuota, Fraccion, Lote, Manzana, Venta, db


def _seed_base_entities():
    fr = Fraccion(numero="900", nombre="Fr Test")
    db.session.add(fr)
    db.session.commit()

    manzana = Manzana(fraccion_id=fr.id, numero=1)
    db.session.add(manzana)
    db.session.commit()

    lote = Lote(
        manzana_id=manzana.id,
        numero=1,
        precio=120000,
        frente=10,
        fondo=12,
        lindero_norte="N",
        lindero_sur="S",
        lindero_este="E",
        lindero_oeste="O",
        estado="Libre",
    )
    cliente = Cliente(
        nombre="Juan",
        apellido="Perez",
        cedula="CI-VENTAS-1",
        telefono_movil="0981000000",
    )
    db.session.add(lote)
    db.session.add(cliente)
    db.session.commit()
    return fr, manzana, lote, cliente


def test_create_venta_validates_foreign_keys(client, auth_headers):
    resp = client.post(
        "/api/ventas",
        json={"lote_id": 99999, "cliente_id": 88888, "precio": 1000},
        headers=auth_headers,
    )
    assert resp.status_code == 400
    payload = resp.get_json()
    assert "errors" in payload
    assert "lote_id" in payload["errors"]
    assert "cliente_id" in payload["errors"]


def test_create_venta_success_contado(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()

    resp = client.post(
        "/api/ventas",
        json={
            "lote_id": lote.id,
            "cliente_id": cliente.id,
            "forma_pago": "Contado",
            "precio": 120000,
            "cantidad_cuotas": 0,
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    data = resp.get_json()
    assert data["lote_id"] == lote.id
    assert data["cliente_id"] == cliente.id
    assert data["forma_pago"] == "Contado"


def test_create_venta_rechaza_lote_con_venta_saldada(client, auth_headers):
    """No registrar nueva venta si la última operación del lote está totalmente cobrada (saldo 0)."""
    _, _, lote, cliente = _seed_base_entities()

    r1 = client.post(
        "/api/ventas",
        json={
            "lote_id": lote.id,
            "cliente_id": cliente.id,
            "forma_pago": "Contado",
            "precio": 120000,
            "cantidad_cuotas": 0,
        },
        headers=auth_headers,
    )
    assert r1.status_code == 201, r1.get_json()
    venta_id = r1.get_json()["id"]

    cob = client.post(
        "/api/cobranzas",
        json={
            "tipo_cobranza": "contado",
            "venta_id": venta_id,
            "fecha_cobro": "2026-01-15",
            "importe_cuota": 1,
        },
        headers=auth_headers,
    )
    assert cob.status_code == 201, cob.get_json()

    r2 = client.post(
        "/api/ventas",
        json={
            "lote_id": lote.id,
            "cliente_id": cliente.id,
            "forma_pago": "Contado",
            "precio": 120000,
            "cantidad_cuotas": 0,
        },
        headers=auth_headers,
    )
    assert r2.status_code == 400
    err = r2.get_json().get("errors") or {}
    assert "lote_id" in err


def test_create_cobranza_refuerzo_requires_venta(client, auth_headers):
    resp = client.post(
        "/api/cobranzas",
        json={"tipo_cobranza": "refuerzo", "importe_cuota": 10000},
        headers=auth_headers,
    )
    assert resp.status_code == 400
    assert "venta_id" in (resp.get_json().get("error") or "")


def test_create_cobranza_refuerzo_success(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-0",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
        refuerzo=100000,
        porcentaje_interes=10,
        iva_interes=True,
        fecha_primer_refuerzo=date(2026, 1, 1),
    )
    db.session.add(venta)
    db.session.commit()

    resp = client.post(
        "/api/cobranzas",
        json={
            "tipo_cobranza": "refuerzo",
            "venta_id": venta.id,
            "fecha_cobro": "2026-02-01",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    data = resp.get_json()
    assert data["tipo_cobranza"] == "refuerzo"
    assert data["venta_id"] == venta.id
    assert data["cuota_id"] is None


def test_create_cobranza_cuota_requires_cuota_id(client, auth_headers):
    resp = client.post(
        "/api/cobranzas",
        json={"tipo_cobranza": "cuota", "importe_cuota": 10000},
        headers=auth_headers,
    )
    assert resp.status_code == 400
    assert "cuota_id" in (resp.get_json().get("error") or "")


def test_create_cobranza_cuota_success_and_updates_saldo(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-1",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 2, 1),
        capital=50000,
        interes=0,
        iva=0,
        total=50000,
        saldo=50000,
    )
    db.session.add(cuota)
    db.session.commit()

    resp = client.post(
        "/api/cobranzas",
        json={
            "tipo_cobranza": "cuota",
            "cuota_id": cuota.id,
            "importe_cuota": 50000,
            "fecha_cobro": "2026-02-01",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201

    db.session.refresh(cuota)
    assert cuota.saldo == 0
    assert cuota.estado == "Pagada"


def test_get_cobranzas_preserva_nuevo_saldo_historico_y_expone_saldo_actual(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-2",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 2, 1),
        capital=50000,
        interes=0,
        iva=0,
        total=50000,
        saldo=50000,
        estado="Pendiente",
    )
    db.session.add(cuota)
    db.session.commit()

    cob = Cobranza(
        numero_recibo="RCP-HIST-1",
        cuota_id=cuota.id,
        venta_id=venta.id,
        tipo_cobranza="cuota",
        fecha_cobro=date(2026, 2, 1),
        concepto="Cuota 1",
        importe_cuota=10000,
        iva_cobrado=0,
        interes_cobrado=0,
        otros_cargos=0,
        descuento_capital=0,
        descuento_interes=0,
        subtotal=10000,
        total_cobrado=10000,
        nuevo_saldo=12345,
        anulado=False,
    )
    db.session.add(cob)
    db.session.commit()

    resp = client.get("/api/cobranzas", headers=auth_headers)
    assert resp.status_code == 200
    data = resp.get_json()
    row = next((x for x in data if x["id"] == cob.id), None)
    assert row is not None
    assert row["nuevo_saldo"] == 12345
    assert row["saldo_operacion_actual"] == 50000


def test_cierre_pendientes_excluye_anuladas_e_incluye_anulado_null(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-3",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 2, 1),
        capital=50000,
        interes=0,
        iva=0,
        total=50000,
        saldo=50000,
        estado="Pendiente",
    )
    db.session.add(cuota)
    db.session.commit()

    c_ok = Cobranza(
        numero_recibo="RCP-CIERRE-OK",
        cuota_id=cuota.id,
        venta_id=venta.id,
        tipo_cobranza="cuota",
        fecha_cobro=date(2026, 2, 1),
        concepto="Cuota OK",
        importe_cuota=10000,
        subtotal=10000,
        total_cobrado=10000,
        anulado=False,
    )
    c_null = Cobranza(
        numero_recibo="RCP-CIERRE-NULL",
        cuota_id=cuota.id,
        venta_id=venta.id,
        tipo_cobranza="cuota",
        fecha_cobro=date(2026, 2, 1),
        concepto="Cuota NULL",
        importe_cuota=8000,
        subtotal=8000,
        total_cobrado=8000,
        anulado=None,
    )
    c_anulada = Cobranza(
        numero_recibo="RCP-CIERRE-ANULADA",
        cuota_id=cuota.id,
        venta_id=venta.id,
        tipo_cobranza="cuota",
        fecha_cobro=date(2026, 2, 1),
        concepto="Cuota anulada",
        importe_cuota=5000,
        subtotal=5000,
        total_cobrado=5000,
        anulado=True,
    )
    db.session.add(c_ok)
    db.session.add(c_null)
    db.session.add(c_anulada)
    db.session.commit()

    resp = client.get("/api/cierre-caja/pendientes", headers=auth_headers)
    assert resp.status_code == 200
    payload = resp.get_json()
    ids = [c["id"] for c in payload["cobranzas"]]
    assert c_ok.id in ids
    assert c_null.id in ids
    assert c_anulada.id not in ids


def test_anular_refuerzo_actualiza_nuevo_saldo_historico(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-4",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
        refuerzo=255000,
        cantidad_refuerzos=1,
        iva_porcentaje=5,
    )
    db.session.add(venta)
    db.session.commit()

    resp_cobro = client.post(
        "/api/cobranzas",
        json={
            "tipo_cobranza": "refuerzo",
            "venta_id": venta.id,
            "fecha_cobro": "2026-03-20",
        },
        headers=auth_headers,
    )
    assert resp_cobro.status_code == 201
    cob = resp_cobro.get_json()
    cob_id = cob["id"]

    resp_anular = client.post(f"/api/cobranzas/{cob_id}/anular", headers=auth_headers)
    assert resp_anular.status_code == 200
    data = resp_anular.get_json()
    assert data["cobranza"]["anulado"] is True
    assert data["cobranza"]["nuevo_saldo"] == 255000


def test_reporte_estado_cuenta_incluye_entrega_y_refuerzo(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-5",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
        estado="Vendido",
        monto_entrega=30000,
        refuerzo=20000,
        cantidad_refuerzos=1,
        fecha_primer_refuerzo=date(2026, 2, 1),
        iva_porcentaje=5,
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 3, 1),
        capital=50000,
        interes=0,
        iva=0,
        total=50000,
        saldo=50000,
        estado="Pendiente",
    )
    db.session.add(cuota)
    db.session.commit()

    cob_entrega = Cobranza(
        numero_recibo="RCP-ENT-1",
        cuota_id=cuota.id,
        venta_id=venta.id,
        tipo_cobranza="entrega",
        fecha_cobro=date(2026, 1, 2),
        concepto="Entrega inicial",
        importe_cuota=29571.43,
        iva_cobrado=428.57,
        interes_cobrado=0,
        otros_cargos=0,
        descuento_capital=0,
        descuento_interes=0,
        subtotal=30000,
        total_cobrado=30000,
        nuevo_saldo=90000,
        anulado=False,
    )
    cob_refuerzo = Cobranza(
        numero_recibo="RCP-REF-1",
        cuota_id=cuota.id,
        venta_id=venta.id,
        tipo_cobranza="refuerzo",
        fecha_cobro=date(2026, 2, 1),
        concepto="Refuerzo 1",
        importe_cuota=19714.29,
        iva_cobrado=285.71,
        interes_cobrado=0,
        otros_cargos=0,
        descuento_capital=0,
        descuento_interes=0,
        subtotal=20000,
        total_cobrado=20000,
        nuevo_saldo=70000,
        anulado=False,
    )
    db.session.add(cob_entrega)
    db.session.add(cob_refuerzo)
    db.session.commit()

    resp = client.get(
        "/api/reportes/estado-cuenta",
        query_string={"cliente_id": cliente.id, "incluir": "todas"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    data = resp.get_json()

    numeros = {str(c["numero"]) for c in data.get("cuotas", [])}
    assert "Entrega" in numeros
    assert "Refuerzo 1" in numeros
    assert data.get("total_pagado", 0) >= 50000


def test_registrar_multiple_con_adelantado_descuenta_siguiente_cuota_y_concepto(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-6",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
        estado="Vendido",
    )
    db.session.add(venta)
    db.session.commit()

    cuota_1 = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 2, 1),
        capital=1000,
        interes=0,
        iva=0,
        total=1000,
        saldo=1000,
        estado="Pendiente",
    )
    cuota_2 = Cuota(
        venta_id=venta.id,
        numero_cuota=2,
        fecha_vencimiento=date(2026, 3, 1),
        capital=1000,
        interes=0,
        iva=0,
        total=1000,
        saldo=1000,
        estado="Pendiente",
    )
    db.session.add(cuota_1)
    db.session.add(cuota_2)
    db.session.commit()

    resp = client.post(
        "/api/cobranzas/registrar-multiple",
        json={
            "fecha_cobro": "2026-02-01",
            "cobrador_id": None,
            "concepto": "Pago de cuota/s: nro 1 - mes Febrero 2026",
            "cliente_id": cliente.id,
            "venta_id": venta.id,
            "monto_adelantado": 500,
            "cuotas": [
                {
                    "cuota_id": cuota_1.id,
                    "capital": 1000,
                    "interes": 0,
                    "iva": 0,
                    "otros_cargos": 0,
                    "descuento_capital": 0,
                    "descuento_interes": 0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    payload = resp.get_json()
    assert payload["resumen"]["monto_adelantado"] == 500

    cob = Cobranza.query.order_by(Cobranza.id.desc()).first()
    assert cob is not None
    assert "Incluye pago adelantado de Cuota 2" in (cob.concepto or "")
    assert float(cob.total_cobrado or 0) == 1500.0

    db.session.refresh(cuota_2)
    assert float(cuota_2.saldo or 0) == 500
    assert float(cuota_2.capital or 0) == 500
    assert cuota_2.estado in ("Pendiente", "Vencida")


def test_registrar_multiple_adelanto_total_cobrado_ok_si_total_cobrar_omitio_adelanto(client, auth_headers):
    """El front antiguo enviaba total_cobrar sin sumar el adelanto; el servidor debe corregir total_cobrado."""
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-6b",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
        estado="Vendido",
    )
    db.session.add(venta)
    db.session.commit()

    cuota_1 = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 2, 1),
        capital=1000,
        interes=0,
        iva=0,
        total=1000,
        saldo=1000,
        estado="Pendiente",
    )
    cuota_2 = Cuota(
        venta_id=venta.id,
        numero_cuota=2,
        fecha_vencimiento=date(2026, 3, 1),
        capital=1000,
        interes=0,
        iva=0,
        total=1000,
        saldo=1000,
        estado="Pendiente",
    )
    db.session.add(cuota_1)
    db.session.add(cuota_2)
    db.session.commit()

    resp = client.post(
        "/api/cobranzas/registrar-multiple",
        json={
            "fecha_cobro": "2026-02-01",
            "cobrador_id": None,
            "concepto": "Pago de cuota/s: nro 1",
            "cliente_id": cliente.id,
            "venta_id": venta.id,
            "total_cobrar": 1000,
            "monto_adelantado": 300,
            "cuotas": [
                {
                    "cuota_id": cuota_1.id,
                    "capital": 1000,
                    "interes": 0,
                    "iva": 0,
                    "otros_cargos": 0,
                    "descuento_capital": 0,
                    "descuento_interes": 0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    cob = Cobranza.query.order_by(Cobranza.id.desc()).first()
    assert float(cob.total_cobrado or 0) == 1300.0


def test_registrar_multiple_con_adelantado_sin_siguiente_cuota_retorna_400(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-7",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
        estado="Vendido",
    )
    db.session.add(venta)
    db.session.commit()

    cuota_1 = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 2, 1),
        capital=1000,
        interes=0,
        iva=0,
        total=1000,
        saldo=1000,
        estado="Pendiente",
    )
    db.session.add(cuota_1)
    db.session.commit()

    resp = client.post(
        "/api/cobranzas/registrar-multiple",
        json={
            "fecha_cobro": "2026-02-01",
            "cobrador_id": None,
            "concepto": "Pago de cuota/s: nro 1 - mes Febrero 2026",
            "cliente_id": cliente.id,
            "venta_id": venta.id,
            "monto_adelantado": 500,
            "cuotas": [
                {
                    "cuota_id": cuota_1.id,
                    "capital": 1000,
                    "interes": 0,
                    "iva": 0,
                    "otros_cargos": 0,
                    "descuento_capital": 0,
                    "descuento_interes": 0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert resp.status_code == 400
    err = (resp.get_json() or {}).get("error", "")
    assert "siguiente cuota pendiente" in err.lower()
    db.session.refresh(cuota_1)
    assert float(cuota_1.saldo or 0) == 1000.0
    assert cuota_1.estado == "Pendiente"
