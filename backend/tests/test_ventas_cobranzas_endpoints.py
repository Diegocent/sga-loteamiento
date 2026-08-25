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
        precio=50000,
        cantidad_cuotas=1,
        forma_pago="Credito",
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 2, 1),
        capital=47619,
        interes=0,
        iva=2381,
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


def test_create_cobranza_cuota_fecha_ddmmyyyy_se_guarda(client, auth_headers):
    fr, manzana, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-EC-DDMM-1",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=50000,
        cantidad_cuotas=1,
        forma_pago="Credito",
        estado="Activo",
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2025, 12, 10),
        capital=47619,
        interes=0,
        iva=2381,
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
            "interes_cobrado": 0,
            "iva_cobrado": 0,
            "fecha_cobro": "09/10/2025",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201, resp.get_json()
    cob = Cobranza.query.filter_by(cuota_id=cuota.id, anulado=False).first()
    assert cob is not None
    assert cob.fecha_cobro == date(2025, 10, 9)

    c_db = Cuota.query.get(cuota.id)
    c_db.interes = 12000.0
    db.session.add(c_db)
    db.session.commit()

    r_ec = client.get(
        f"/api/cobranzas/estado-cuenta-detalle?fraccion_id={fr.id}&manzana=1&lote={lote.id}",
        headers=auth_headers,
    )
    assert r_ec.status_code == 200
    cuotas_ec = r_ec.get_json().get("cuotas") or []
    c1 = next((x for x in cuotas_ec if x.get("numero_cuota") == 1 and not x.get("es_entrega")), None)
    assert c1 is not None
    assert c1.get("fecha_pago", "").startswith("2025-10-09")
    assert float(c1.get("interes") or 0) == 0.0


def test_estado_cuenta_encuentra_cobranza_sin_venta_id(client, auth_headers):
    """Cobranzas antiguas solo con cuota_id (venta_id NULL) deben alimentar fecha/montos del PDF."""
    fr, manzana, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-EC-NULLVID",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        forma_pago="Credito",
        estado="Activo",
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2025, 12, 10),
        capital=394286,
        interes=12000,
        iva=6914,
        total=413200,
        saldo=0,
        estado="Pagada",
    )
    db.session.add(cuota)
    db.session.commit()

    cob = Cobranza(
        numero_recibo="RCP-NULL-VENTA-001",
        numero_factura="RCP-NULL-VENTA-001",
        cuota_id=cuota.id,
        venta_id=None,
        tipo_cobranza="cuota",
        fecha_cobro=date(2025, 10, 9),
        concepto="Cuota 1",
        importe_cuota=394286,
        iva_cobrado=6914,
        interes_cobrado=0,
        otros_cargos=0,
        descuento_capital=0,
        descuento_interes=0,
        subtotal=394286,
        total_cobrado=401200,
        anulado=False,
    )
    db.session.add(cob)
    db.session.commit()

    r_ec = client.get(
        f"/api/cobranzas/estado-cuenta-detalle?fraccion_id={fr.id}&manzana=1&lote={lote.id}",
        headers=auth_headers,
    )
    assert r_ec.status_code == 200
    cuotas_ec = r_ec.get_json().get("cuotas") or []
    c1 = next((x for x in cuotas_ec if x.get("numero_cuota") == 1 and not x.get("es_entrega")), None)
    assert c1 is not None
    assert c1.get("fecha_pago", "").startswith("2025-10-09")
    assert float(c1.get("interes") or 0) == 0.0


def test_get_cobranzas_preserva_nuevo_saldo_historico_y_expone_saldo_actual(client, auth_headers):
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-2",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=50000,
        cantidad_cuotas=1,
        forma_pago="Credito",
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 2, 1),
        capital=47619,
        interes=0,
        iva=2381,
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
    # Saldo actual = costo canónico (50.000) − cobrado previo (10.000) = 40.000.
    assert row["saldo_operacion_actual"] == 40000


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


def test_registrar_multiple_no_aplica_mora_si_fecha_cobro_no_es_posterior_al_vencimiento(client, auth_headers):
    """Si la fecha de cobro es el mismo día o antes del vencimiento, no se cobra interés ni IVA sobre interés."""
    _, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-1-1-NMORA",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=200000,
        forma_pago="Credito",
        estado="Vendido",
        porcentaje_interes=10.0,
        iva_porcentaje=5,
        iva_interes=True,
    )
    db.session.add(venta)
    db.session.commit()

    cuota_1 = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 8, 1),
        capital=100000,
        interes=0,
        iva=15000,
        total=115000,
        saldo=115000,
        estado="Pendiente",
    )
    db.session.add(cuota_1)
    db.session.commit()

    resp = client.post(
        "/api/cobranzas/registrar-multiple",
        json={
            "fecha_cobro": "2026-08-01",
            "cobrador_id": None,
            "concepto": "Pago cuota 1",
            "cliente_id": cliente.id,
            "venta_id": venta.id,
            "cuotas": [
                {
                    "cuota_id": cuota_1.id,
                    "capital": 100000,
                    "interes": 99999,
                    "iva": 20000,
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
    assert cob is not None
    assert float(cob.interes_cobrado or 0) == 0.0
    assert float(cob.iva_cobrado or 0) < 25000


def test_cuotas_vencidas_usa_costo_canonico_aunque_capital_iva_esten_stale(client, auth_headers):
    """
    Aunque la BD tenga capital/IVA/total inconsistentes (datos viejos), el endpoint debe devolver
    capital + IVA = costo canónico de la cuota (precio − descuento − entrega − refuerzos / cant_cuotas)
    y `total_programado` igual a ese costo. Sobre vencidas suma interés y su IVA dentro del IVA mostrado.
    """
    fr, _, lote, cliente = _seed_base_entities()
    # 1 cuota de 400.000 (precio 400.000, sin entrega, sin refuerzos, sin descuento).
    venta = Venta(
        numero_venta="900-CANON-1",
        fecha=date(2025, 12, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=400000,
        descuento_monto=0,
        monto_entrega=0,
        refuerzo=0,
        cantidad_refuerzos=0,
        cantidad_cuotas=1,
        forma_pago="Credito",
        estado="Activo",
        porcentaje_interes=3.0,
        iva_porcentaje=5,
        iva_interes=True,
    )
    db.session.add(venta)
    db.session.commit()

    cuota_stale = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2025, 12, 10),
        capital=395469,
        interes=0,
        iva=6935,
        total=414440,
        saldo=414440,
        estado="Pendiente",
    )
    db.session.add(cuota_stale)
    db.session.commit()

    fecha_actual = date.today()
    venc = date(2025, 12, 10)
    # Interés ACUMULATIVO: meses calendario de atraso entre vencimiento y hoy (el endpoint usa date.today()).
    meses_atraso = max(0, (fecha_actual.year - venc.year) * 12 + (fecha_actual.month - venc.month))
    aplica_mora = meses_atraso > 0

    resp = client.get(
        f"/api/cobranzas/cuotas-vencidas?fraccion_id={fr.id}&manzana=1&lote={lote.id}",
        headers=auth_headers,
    )
    assert resp.status_code == 200, resp.get_json()
    cuotas = (resp.get_json() or {}).get("cuotas") or []
    c1 = next((c for c in cuotas if int(c.get("numero_cuota") or 0) == 1), None)
    assert c1 is not None
    assert int(c1.get("total_programado") or 0) == 400000
    capital = float(c1.get("capital") or 0)
    iva = float(c1.get("iva") or 0)
    interes = float(c1.get("interes") or 0)
    total = float(c1.get("total") or 0)
    iva_base_esperado = round(400000 * 0.30 / 21)
    capital_esperado = 400000 - iva_base_esperado
    if aplica_mora:
        interes_esperado = 400000 * 0.03 * meses_atraso
        iva_interes_esperado = round(interes_esperado / 10)
        assert capital == capital_esperado
        assert abs(iva - (iva_base_esperado + iva_interes_esperado)) <= 1
        assert abs(interes - interes_esperado) <= 1
        assert abs(total - (capital + iva + interes)) <= 1
    else:
        assert capital == capital_esperado
        assert iva == iva_base_esperado
        assert interes == 0.0
        assert total == 400000


def test_registrar_multiple_interes_acumulativo_por_meses_de_atraso(client, auth_headers):
    """
    El interés moratorio es ACUMULATIVO: cobrar 10 meses después del vencimiento aplica
    el interés mensual × 10, y el IVA sobre interés se calcula sobre ese interés acumulado.
    """
    fr, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-ACUM-1",
        fecha=date(2025, 12, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=400000,
        descuento_monto=0,
        monto_entrega=0,
        refuerzo=0,
        cantidad_refuerzos=0,
        cantidad_cuotas=1,
        forma_pago="Credito",
        estado="Activo",
        porcentaje_interes=3.0,
        iva_porcentaje=5,
        iva_interes=True,
    )
    db.session.add(venta)
    db.session.commit()

    cuota_1 = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2025, 12, 10),
        capital=394286,
        interes=0,
        iva=5714,
        total=400000,
        saldo=400000,
        estado="Pendiente",
    )
    db.session.add(cuota_1)
    db.session.commit()

    # Cobro 10 meses calendario después del vencimiento (12/2025 -> 10/2026).
    resp = client.post(
        "/api/cobranzas/registrar-multiple",
        json={
            "fecha_cobro": "2026-10-15",
            "cobrador_id": None,
            "concepto": "Pago cuota 1 atrasada",
            "cliente_id": cliente.id,
            "venta_id": venta.id,
            "cuotas": [
                {
                    "cuota_id": cuota_1.id,
                    "capital": 394286,
                    "interes": 0,
                    "iva": 5714,
                    "otros_cargos": 0,
                    "descuento_capital": 0,
                    "descuento_interes": 0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201, resp.get_json()
    cob = Cobranza.query.order_by(Cobranza.id.desc()).first()
    assert cob is not None
    interes_esperado = 400000 * 0.03 * 10  # interés mensual × 10 meses
    iva_base_esperado = round(400000 * 0.30 / 21)
    iva_interes_esperado = round(interes_esperado / 10)
    assert abs(float(cob.interes_cobrado or 0) - interes_esperado) <= 1
    assert abs(float(cob.iva_cobrado or 0) - (iva_base_esperado + iva_interes_esperado)) <= 2


def test_registrar_multiple_caso_exacto_cuota_1m_2_meses_atraso_iva5(client, auth_headers):
    """
    Caso de referencia dado por el cliente: cuota de Gs. 1.000.000, IVA de venta 5%, atrasada
    2 meses calendario con interés moratorio del 3% mensual (ACUMULATIVO: 3% × 2 meses).

    Desglose esperado (fuente de verdad para `desgloseFacturaDesdeCobranzas` en el frontend):
      - Interés = 1.000.000 × 3% × 2 = 60.000 (interés puro, sin su IVA).
      - IVA sobre interés = 60.000 / 10 = 6.000.
      - IVA sobre capital (70/30) = (1.000.000 × 0.30) / 21 = 14.285,71 -> redondeado 14.286.
      - `importe_cuota` (capital neto, sin IVA) = 1.000.000 − 14.286 = 985.714.
      - `iva_cobrado` = 14.286 (capital) + 6.000 (interés) = 20.286.
      - `interes_cobrado` = 60.000.
      - Total cobrado = 985.714 + 60.000 + 20.286 = 1.066.000, que reconstruye:
        Exenta 700.000 + Gravada 5% 300.000 (= 100% del capital) + Gravada 10% 66.000 (interés + su IVA).
    """
    fr, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-CASO-1M",
        fecha=date(2025, 12, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=1000000,
        descuento_monto=0,
        monto_entrega=0,
        refuerzo=0,
        cantidad_refuerzos=0,
        cantidad_cuotas=1,
        forma_pago="Credito",
        estado="Activo",
        porcentaje_interes=3.0,
        iva_porcentaje=5,
        iva_interes=True,
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2025, 12, 10),
        capital=985714,
        interes=0,
        iva=14286,
        total=1000000,
        saldo=1000000,
        estado="Pendiente",
    )
    db.session.add(cuota)
    db.session.commit()

    # Vencimiento 12/2025, cobro 02/2026 -> 2 meses calendario de atraso.
    resp = client.post(
        "/api/cobranzas/registrar-multiple",
        json={
            "fecha_cobro": "2026-02-15",
            "cobrador_id": None,
            "concepto": "Pago cuota 1 atrasada",
            "cliente_id": cliente.id,
            "venta_id": venta.id,
            "cuotas": [
                {
                    "cuota_id": cuota.id,
                    "capital": 985714,
                    "interes": 0,
                    "iva": 14286,
                    "otros_cargos": 0,
                    "descuento_capital": 0,
                    "descuento_interes": 0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201, resp.get_json()
    cob = Cobranza.query.order_by(Cobranza.id.desc()).first()
    assert cob is not None
    assert float(cob.interes_cobrado or 0) == 60000
    assert float(cob.iva_cobrado or 0) == 20286
    assert float(cob.importe_cuota or 0) == 985714
    total = float(cob.importe_cuota or 0) + float(cob.interes_cobrado or 0) + float(cob.iva_cobrado or 0)
    assert total == 1066000


def test_registrar_multiple_caso_exacto_cuota_10m_7_meses_atraso_iva5(client, auth_headers):
    """
    Caso de referencia dado por el cliente: cuota de Gs. 10.000.000 (venta de Gs. 100.000.000 en
    10 cuotas), IVA de venta 5%, atrasada 7 meses calendario con interés moratorio del 3% mensual
    ACUMULATIVO. El total esperado incluye el 10% de IVA sobre el interés (misma regla validada en
    `test_registrar_multiple_caso_exacto_cuota_1m_2_meses_atraso_iva5`), aunque a primera vista
    "capital + interés puro" (10.000.000 + 2.100.000 = 12.100.000) parezca el total: el monto
    correcto a cobrar suma además el 10% de IVA sobre esos 2.100.000 de interés (210.000), dando
    Gs. 12.310.000.
    """
    fr, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-CASO-10M",
        fecha=date(2025, 6, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=100000000,
        descuento_monto=0,
        monto_entrega=0,
        refuerzo=0,
        cantidad_refuerzos=0,
        cantidad_cuotas=10,
        forma_pago="Credito",
        estado="Activo",
        porcentaje_interes=3.0,
        iva_porcentaje=5,
        iva_interes=True,
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2026, 1, 10),
        capital=9857143,
        interes=0,
        iva=142857,
        total=10000000,
        saldo=10000000,
        estado="Pendiente",
    )
    db.session.add(cuota)
    db.session.commit()

    # Vencimiento 01/2026, cobro 08/2026 -> 7 meses calendario de atraso.
    resp = client.post(
        "/api/cobranzas/registrar-multiple",
        json={
            "fecha_cobro": "2026-08-15",
            "cobrador_id": None,
            "concepto": "Pago cuota 1 atrasada",
            "cliente_id": cliente.id,
            "venta_id": venta.id,
            "cuotas": [
                {
                    "cuota_id": cuota.id,
                    "capital": 9857143,
                    "interes": 0,
                    "iva": 142857,
                    "otros_cargos": 0,
                    "descuento_capital": 0,
                    "descuento_interes": 0,
                }
            ],
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201, resp.get_json()
    cob = Cobranza.query.order_by(Cobranza.id.desc()).first()
    assert cob is not None
    assert float(cob.interes_cobrado or 0) == 2100000  # 10.000.000 x 3% x 7 meses
    assert float(cob.iva_cobrado or 0) == 352857  # 142.857 (capital) + 210.000 (10% s/interés)
    assert float(cob.importe_cuota or 0) == 9857143
    total = float(cob.importe_cuota or 0) + float(cob.interes_cobrado or 0) + float(cob.iva_cobrado or 0)
    assert total == 12310000


def test_registrar_multiple_descuento_interes_no_afecta_capital_ni_iva_persistidos(client, auth_headers):
    """
    El descuento de interés (condonar parte de la mora) se ingresa como interés PURO, sin su IVA:
    el backend debe restar automáticamente el 10% de IVA correspondiente a ese monto de
    `iva_cobrado` (para no dejar "colgado" el IVA de un interés que se está perdonando), pero NO
    debe alterar el capital (`importe_cuota`) ni el interés bruto persistido (`interes_cobrado`),
    que son la fuente de verdad que usa el frontend para armar Exenta/Gravada 5%/Gravada 10% de
    la factura (`desgloseFacturaDesdeCobranzas`). Si el descuento modificara el capital, el
    desglose de la factura contaminaría el capital con un descuento que es exclusivamente de
    interés.
    """
    fr, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-DESC-INT-1",
        fecha=date(2025, 12, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=1000000,
        descuento_monto=0,
        monto_entrega=0,
        refuerzo=0,
        cantidad_refuerzos=0,
        cantidad_cuotas=1,
        forma_pago="Credito",
        estado="Activo",
        porcentaje_interes=3.0,
        iva_porcentaje=5,
        iva_interes=True,
    )
    db.session.add(venta)
    db.session.commit()

    cuota = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2025, 12, 10),
        capital=985714,
        interes=0,
        iva=14286,
        total=1000000,
        saldo=1000000,
        estado="Pendiente",
    )
    db.session.add(cuota)
    db.session.commit()

    # Vencimiento 12/2025, cobro 02/2026 -> 2 meses de atraso. Se condona 1 de los 2 meses de
    # interés (Gs. 30.000) con descuento_interes; descuento_capital = 0.
    resp = client.post(
        "/api/cobranzas/registrar-multiple",
        json={
            "fecha_cobro": "2026-02-15",
            "cobrador_id": None,
            "concepto": "Pago cuota 1 atrasada con descuento de interés",
            "cliente_id": cliente.id,
            "venta_id": venta.id,
            "cuotas": [
                {
                    "cuota_id": cuota.id,
                    "capital": 985714,
                    "interes": 0,
                    "iva": 14286,
                    "otros_cargos": 0,
                    "descuento_capital": 0,
                    "descuento_interes": 30000,
                }
            ],
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201, resp.get_json()
    cob = Cobranza.query.order_by(Cobranza.id.desc()).first()
    assert cob is not None
    # Capital e interés bruto intactos (sin el descuento aplicado): son la fuente de verdad del
    # capital en la factura; el descuento de interés NUNCA debe tocar el capital.
    assert float(cob.importe_cuota or 0) == 985714
    assert float(cob.interes_cobrado or 0) == 60000
    # El IVA persistido SÍ se reduce, pero solo en la porción correspondiente al interés
    # condonado: 20.286 (14.286 capital + 6.000 interés) - 3.000 (10% de los 30.000 descontados).
    assert float(cob.iva_cobrado or 0) == 17286
    # El descuento se registra aparte, por tipo, y reduce el total efectivamente cobrado.
    assert float(cob.descuento_capital or 0) == 0
    assert float(cob.descuento_interes or 0) == 30000
    assert float(cob.total_cobrado or 0) == 1033000  # 985.714 + (60.000 - 30.000) + 17.286


def test_cuotas_vencidas_autosana_cuota_pagada_con_saldo_residual_stale(client, auth_headers):
    """
    Si la BD tiene saldo > 0 pero el monto cobrado en la cuota ya cubre el costo canónico,
    el endpoint debe regularizar el estado a Pagada (auto-healing) y excluirla del listado.
    """
    fr, _, lote, cliente = _seed_base_entities()
    venta = Venta(
        numero_venta="900-AUTO-HEAL-1",
        fecha=date(2025, 12, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=400000,
        cantidad_cuotas=2,
        forma_pago="Credito",
        estado="Activo",
        porcentaje_interes=3.0,
        iva_porcentaje=5,
        iva_interes=True,
    )
    db.session.add(venta)
    db.session.commit()

    cuota_pagada_stale = Cuota(
        venta_id=venta.id,
        numero_cuota=1,
        fecha_vencimiento=date(2025, 12, 10),
        capital=395469,
        interes=0,
        iva=6935,
        total=414440,
        saldo=14440,
        estado="Pendiente",
    )
    cuota_pendiente = Cuota(
        venta_id=venta.id,
        numero_cuota=2,
        fecha_vencimiento=date(2026, 1, 10),
        capital=200000,
        interes=0,
        iva=10500,
        total=210500,
        saldo=210500,
        estado="Pendiente",
    )
    db.session.add(cuota_pagada_stale)
    db.session.add(cuota_pendiente)
    db.session.commit()

    cob = Cobranza(
        numero_recibo="RCP-AUTOHEAL-1",
        cuota_id=cuota_pagada_stale.id,
        venta_id=venta.id,
        tipo_cobranza="cuota",
        fecha_cobro=date(2025, 12, 5),
        concepto="Cuota 1 sin mora",
        importe_cuota=394286,
        iva_cobrado=5714,
        interes_cobrado=0,
        otros_cargos=0,
        descuento_capital=0,
        descuento_interes=0,
        subtotal=394286,
        total_cobrado=200000,
        anulado=False,
    )
    db.session.add(cob)
    db.session.commit()

    cob.total_cobrado = 400000
    db.session.add(cob)
    db.session.commit()

    resp = client.get(
        f"/api/cobranzas/cuotas-vencidas?fraccion_id={fr.id}&manzana=1&lote={lote.id}",
        headers=auth_headers,
    )
    assert resp.status_code == 200
    cuotas = (resp.get_json() or {}).get("cuotas") or []
    nums = [int(c.get("numero_cuota") or 0) for c in cuotas if not c.get("es_entrega")]
    assert 1 not in nums, f"Cuota 1 debería estar Pagada (auto-healing), pero apareció en vencidas: {nums}"
    assert 2 in nums

    db.session.refresh(cuota_pagada_stale)
    assert cuota_pagada_stale.estado == "Pagada"
    assert float(cuota_pagada_stale.saldo or 0) == 0.0


def test_patch_actualizar_numero_factura_lote(client, auth_headers):
    c = Cobranza(
        numero_recibo="RCP-NF-1",
        numero_factura="AAA-OLD-1",
        cuota_id=None,
        venta_id=None,
        tipo_cobranza="refuerzo",
        fecha_cobro=date.today(),
        concepto="t",
        importe_cuota=0,
        subtotal=1,
        total_cobrado=1,
        anulado=False,
    )
    db.session.add(c)
    db.session.commit()

    resp = client.patch(
        "/api/cobranzas/actualizar-numero-factura",
        json={"cobranza_ids": [c.id], "numero_factura": "AAA-NEW-1"},
        headers=auth_headers,
    )
    assert resp.status_code == 200, resp.get_json()
    db.session.refresh(c)
    assert c.numero_factura == "AAA-NEW-1"


def test_patch_actualizar_numero_factura_conflicto_otra_cobranza(client, auth_headers):
    a = Cobranza(
        numero_recibo="RCP-NF-A",
        numero_factura="FACT-A",
        cuota_id=None,
        venta_id=None,
        tipo_cobranza="refuerzo",
        fecha_cobro=date.today(),
        concepto="x",
        importe_cuota=0,
        subtotal=1,
        total_cobrado=1,
        anulado=False,
    )
    b = Cobranza(
        numero_recibo="RCP-NF-B",
        numero_factura="FACT-B",
        cuota_id=None,
        venta_id=None,
        tipo_cobranza="refuerzo",
        fecha_cobro=date.today(),
        concepto="y",
        importe_cuota=0,
        subtotal=1,
        total_cobrado=1,
        anulado=False,
    )
    db.session.add_all([a, b])
    db.session.commit()

    resp = client.patch(
        "/api/cobranzas/actualizar-numero-factura",
        json={"cobranza_ids": [b.id], "numero_factura": "FACT-A"},
        headers=auth_headers,
    )
    assert resp.status_code == 409
