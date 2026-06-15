from datetime import date

from models import Cliente, Fraccion, Lote, Manzana, Venta, db


def test_cliente_crear_con_campos_opcionales_vacios(client, auth_headers):
    """Crear un cliente solo con nombre y cédula (resto opcional) y recuperarlo intacto."""
    resp = client.post(
        "/api/catalogos/clientes",
        json={
            "nombre": "Solo",
            "cedula": "ci-opt-001",
            # apellido, pais, estado_civil, sexo y demás se omiten (opcionales)
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201, resp.get_json()
    creado = resp.get_json()
    cid = creado["id"]
    assert creado["nombre"] == "Solo"
    assert creado["cedula"] == "ci-opt-001"
    # Campos opcionales no provistos no deben exigirse ni romper la creación.
    assert (creado.get("apellido") or "") == ""
    assert creado.get("pais") in (None, "")
    assert creado.get("sexo") in (None, "")

    # Recuperación por GET detalle: mismos valores (sin pedir opcionales).
    get_resp = client.get(f"/api/catalogos/clientes/{cid}", headers=auth_headers)
    assert get_resp.status_code == 200
    detalle = get_resp.get_json()
    assert detalle["nombre"] == "Solo"
    assert detalle["cedula"] == "ci-opt-001"


def test_cliente_actualizar_no_exige_opcionales_y_persiste(client, auth_headers):
    """Actualizar un cliente dejando opcionales vacíos no debe fallar; persiste los provistos."""
    cli = Cliente(nombre="Edit", apellido="", cedula="ci-opt-002")
    db.session.add(cli)
    db.session.commit()
    cid = cli.id

    resp = client.put(
        f"/api/catalogos/clientes/{cid}",
        json={
            "nombre": "Editado",
            "apellido": "",          # opcional vacío -> no debe romper (NOT NULL -> "")
            "pais": None,            # opcional
            "estado_civil": "",      # opcional -> null
            "sexo": "masculino",     # provisto
            "telefono_movil": "0981-111111",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 200, resp.get_json()
    actualizado = resp.get_json()
    assert actualizado["nombre"] == "Editado"
    assert (actualizado.get("apellido") or "") == ""
    assert actualizado.get("estado_civil") in (None, "")
    assert actualizado.get("sexo") == "masculino"
    assert actualizado.get("telefono_movil") == "0981-111111"


def test_fracciones_crud_flow(client, auth_headers):
    create_resp = client.post(
        "/api/catalogos/fracciones",
        json={"numero": "100", "nombre": "Fraccion QA"},
        headers=auth_headers,
    )
    assert create_resp.status_code == 201
    fraccion_id = create_resp.get_json()["id"]

    list_resp = client.get("/api/catalogos/fracciones", headers=auth_headers)
    assert list_resp.status_code == 200
    assert any(f["id"] == fraccion_id for f in list_resp.get_json())

    get_resp = client.get(f"/api/catalogos/fracciones/{fraccion_id}", headers=auth_headers)
    assert get_resp.status_code == 200
    assert get_resp.get_json()["numero"] == "100"

    update_resp = client.put(
        f"/api/catalogos/fracciones/{fraccion_id}",
        json={"nombre": "Fraccion QA Editada"},
        headers=auth_headers,
    )
    assert update_resp.status_code == 200
    assert update_resp.get_json()["nombre"] == "Fraccion QA Editada"

    delete_resp = client.delete(f"/api/catalogos/fracciones/{fraccion_id}", headers=auth_headers)
    assert delete_resp.status_code == 204


def test_fracciones_validations(client, auth_headers):
    resp_missing = client.post("/api/catalogos/fracciones", json={}, headers=auth_headers)
    assert resp_missing.status_code == 400
    assert "errors" in resp_missing.get_json()

    first = client.post(
        "/api/catalogos/fracciones",
        json={"numero": "200", "nombre": "Fraccion Unica"},
        headers=auth_headers,
    )
    assert first.status_code == 201

    duplicate = client.post(
        "/api/catalogos/fracciones",
        json={"numero": "200", "nombre": "Fraccion Duplicada"},
        headers=auth_headers,
    )
    assert duplicate.status_code == 400
    assert "numero" in duplicate.get_json().get("errors", {})


def test_lotes_create_and_update_validation(client, auth_headers):
    fr = Fraccion(numero="300", nombre="F3")
    fr2 = Fraccion(numero="301", nombre="F4")
    from models import db

    db.session.add(fr)
    db.session.add(fr2)
    db.session.commit()

    invalid_linderos = client.post(
        "/api/catalogos/lotes",
        json={
            "fraccion_id": fr.id,
            "manzana": 1,
            "numero": 1,
            "frente": 10,
            "fondo": 12,
            "precio": 1000,
        },
        headers=auth_headers,
    )
    assert invalid_linderos.status_code == 400

    create = client.post(
        "/api/catalogos/lotes",
        json={
            "fraccion_id": fr.id,
            "manzana": 1,
            "numero": 1,
            "frente": 10,
            "fondo": 12,
            "lado_a": 8,
            "lado_b": 10,
            "precio": 1000,
            "lindero_norte": "calle 1",
            "lindero_sur": "calle 2",
            "lindero_este": "lote 2",
            "lindero_oeste": "lote 3",
        },
        headers=auth_headers,
    )
    assert create.status_code == 201
    lote_id = create.get_json()["id"]
    assert create.get_json()["superficie"] == 99

    update_invalid = client.put(
        f"/api/catalogos/lotes/{lote_id}",
        json={"frente": 0},
        headers=auth_headers,
    )
    assert update_invalid.status_code == 400


def test_lotes_duplicate_in_same_manzana(client, auth_headers):
    fr = Fraccion(numero="400", nombre="F4")
    from models import db

    db.session.add(fr)
    db.session.commit()
    manzana = Manzana(fraccion_id=fr.id, numero=1)
    db.session.add(manzana)
    db.session.commit()
    existing = Lote(
        manzana_id=manzana.id,
        numero=5,
        precio=1000,
        frente=10,
        fondo=10,
        lindero_norte="N",
        lindero_sur="S",
        lindero_este="E",
        lindero_oeste="O",
    )
    db.session.add(existing)
    db.session.commit()

    resp = client.post(
        "/api/catalogos/lotes",
        json={
            "fraccion_id": fr.id,
            "manzana": 1,
            "numero": 5,
            "frente": 10,
            "fondo": 10,
            "precio": 2000,
            "lindero_norte": "N2",
            "lindero_sur": "S2",
            "lindero_este": "E2",
            "lindero_oeste": "O2",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 400


def test_lotes_ultimo_propietario_desde_numero_venta_si_lote_id_incorrecto(client, auth_headers):
    """Cruza fracción-manzana-lote del número de venta cuando ventas.lote_id no coincide con el lote físico."""
    fr = Fraccion(numero="777", nombre="F777")
    db.session.add(fr)
    db.session.commit()
    manzana = Manzana(fraccion_id=fr.id, numero=1)
    db.session.add(manzana)
    db.session.commit()
    lote_ok = Lote(
        manzana_id=manzana.id,
        numero=10,
        precio=1,
        frente=1,
        fondo=1,
        lindero_norte="n",
        lindero_sur="s",
        lindero_este="e",
        lindero_oeste="o",
        estado="Vendido",
    )
    lote_wrong = Lote(
        manzana_id=manzana.id,
        numero=99,
        precio=1,
        frente=1,
        fondo=1,
        lindero_norte="n",
        lindero_sur="s",
        lindero_este="e",
        lindero_oeste="o",
        estado="Libre",
    )
    cliente = Cliente(
        nombre="Ana",
        apellido="Gomez",
        cedula="ci-777-prop",
        telefono_movil="0991000777",
    )
    db.session.add_all([lote_ok, lote_wrong, cliente])
    db.session.commit()
    venta = Venta(
        numero_venta="777-1-10-0",
        fecha=date(2026, 1, 1),
        lote_id=lote_wrong.id,
        cliente_id=cliente.id,
        precio=1000,
        precio_neto=1000,
        forma_pago="Contado",
        estado="Vendido",
    )
    db.session.add(venta)
    db.session.commit()

    r = client.get("/api/catalogos/lotes", headers=auth_headers)
    assert r.status_code == 200
    rows = r.get_json()
    row_ok = next(x for x in rows if x["id"] == lote_ok.id)
    assert "Ana" in (row_ok.get("ultimo_propietario") or "")


def test_lotes_ultimo_propietario_numero_venta_solo_tres_tramos(client, auth_headers):
    """Importes antiguos con 'fracción-manzana-lote' sin sufijo (sin cuarto tramo)."""
    fr = Fraccion(numero="333", nombre="F333")
    db.session.add(fr)
    db.session.commit()
    manzana = Manzana(fraccion_id=fr.id, numero=2)
    db.session.add(manzana)
    db.session.commit()
    lote_ok = Lote(
        manzana_id=manzana.id,
        numero=7,
        precio=1,
        frente=1,
        fondo=1,
        lindero_norte="n",
        lindero_sur="s",
        lindero_este="e",
        lindero_oeste="o",
        estado="Vendido",
    )
    lote_wrong = Lote(
        manzana_id=manzana.id,
        numero=99,
        precio=1,
        frente=1,
        fondo=1,
        lindero_norte="n",
        lindero_sur="s",
        lindero_este="e",
        lindero_oeste="o",
        estado="Libre",
    )
    cliente = Cliente(
        nombre="Luis",
        apellido="TresTramos",
        cedula="ci-333-3t",
        telefono_movil="0991000333",
    )
    db.session.add_all([lote_ok, lote_wrong, cliente])
    db.session.commit()
    venta = Venta(
        numero_venta="333-2-7",
        fecha=date(2026, 3, 1),
        lote_id=lote_wrong.id,
        cliente_id=cliente.id,
        precio=1000,
        precio_neto=1000,
        forma_pago="Contado",
        estado="Vendido",
    )
    db.session.add(venta)
    db.session.commit()

    r = client.get("/api/catalogos/lotes", headers=auth_headers)
    assert r.status_code == 200
    rows = r.get_json()
    row_ok = next(x for x in rows if x["id"] == lote_ok.id)
    assert "Luis" in (row_ok.get("ultimo_propietario") or "")


def test_lotes_propietario_cuando_manzana_es_entero_y_numero_venta_tiene_letra(client, auth_headers):
    """Ej. manzana 5 en catálogo y '999-5F-56-0' en venta (misma parte numérica)."""
    fr = Fraccion(numero="999", nombre="F999")
    db.session.add(fr)
    db.session.commit()
    manzana = Manzana(fraccion_id=fr.id, numero=5)
    db.session.add(manzana)
    db.session.commit()
    lote_ok = Lote(
        manzana_id=manzana.id,
        numero=56,
        precio=1,
        frente=1,
        fondo=1,
        lindero_norte="n",
        lindero_sur="s",
        lindero_este="e",
        lindero_oeste="o",
        estado="Vendido",
    )
    lote_wrong = Lote(
        manzana_id=manzana.id,
        numero=99,
        precio=1,
        frente=1,
        fondo=1,
        lindero_norte="n",
        lindero_sur="s",
        lindero_este="e",
        lindero_oeste="o",
        estado="Libre",
    )
    cliente = Cliente(
        nombre="Carla",
        apellido="Mesa",
        cedula="ci-999-mz",
        telefono_movil="0991000999",
    )
    db.session.add_all([lote_ok, lote_wrong, cliente])
    db.session.commit()
    venta = Venta(
        numero_venta="999-5F-56-0",
        fecha=date(2026, 2, 1),
        lote_id=lote_wrong.id,
        cliente_id=cliente.id,
        precio=1000,
        precio_neto=1000,
        forma_pago="Contado",
        estado="Vendido",
    )
    db.session.add(venta)
    db.session.commit()

    r = client.get("/api/catalogos/lotes", headers=auth_headers)
    assert r.status_code == 200
    rows = r.get_json()
    row_ok = next(x for x in rows if x["id"] == lote_ok.id)
    assert "Carla" in (row_ok.get("ultimo_propietario") or "")


def test_lote_listado_muestra_finalizado_sin_saldo_operacion(client, auth_headers):
    """Con venta al contado cobrada, el listado muestra Finalizado aunque en BD el lote siga en Vendido."""
    fr = Fraccion(numero="888", nombre="F888")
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
        fondo=10,
        lindero_norte="n",
        lindero_sur="s",
        lindero_este="e",
        lindero_oeste="o",
        estado="Vendido",
    )
    cliente = Cliente(
        nombre="Bob",
        apellido="Lee",
        cedula="ci-888-fin",
        telefono_movil="0991000888",
    )
    db.session.add_all([lote, cliente])
    db.session.commit()
    venta = Venta(
        numero_venta="888-1-1-0",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        precio_neto=120000,
        forma_pago="Contado",
        estado="Vendido",
    )
    db.session.add(venta)
    db.session.commit()

    cob = client.post(
        "/api/cobranzas",
        json={
            "tipo_cobranza": "contado",
            "venta_id": venta.id,
            "fecha_cobro": "2026-01-15",
            "importe_cuota": 1,
        },
        headers=auth_headers,
    )
    assert cob.status_code == 201, cob.get_json()

    r = client.get("/api/catalogos/lotes", headers=auth_headers)
    assert r.status_code == 200
    rows = r.get_json()
    row = next(x for x in rows if x["id"] == lote.id)
    assert row.get("estado") == "finalizado"


def test_lote_no_muestra_propietario_con_venta_pendiente(client, auth_headers):
    """No debe asignar propietario si la única venta está en estado pendiente."""
    fr = Fraccion(numero="889", nombre="F889")
    db.session.add(fr)
    db.session.commit()
    manzana = Manzana(fraccion_id=fr.id, numero=1)
    db.session.add(manzana)
    db.session.commit()
    lote = Lote(
        manzana_id=manzana.id,
        numero=2,
        precio=120000,
        frente=10,
        fondo=10,
        lindero_norte="n",
        lindero_sur="s",
        lindero_este="e",
        lindero_oeste="o",
        estado="Libre",
    )
    cliente = Cliente(
        nombre="Pepe",
        apellido="Pendiente",
        cedula="ci-889-pend",
        telefono_movil="0991000889",
    )
    db.session.add_all([lote, cliente])
    db.session.commit()

    venta = Venta(
        numero_venta="889-1-2-0",
        fecha=date(2026, 1, 1),
        lote_id=lote.id,
        cliente_id=cliente.id,
        precio=120000,
        precio_neto=120000,
        forma_pago="Credito",
        estado="Pendiente",
    )
    db.session.add(venta)
    db.session.commit()

    r = client.get("/api/catalogos/lotes", headers=auth_headers)
    assert r.status_code == 200
    rows = r.get_json()
    row = next(x for x in rows if x["id"] == lote.id)
    assert (row.get("ultimo_propietario") or "").strip() == ""
