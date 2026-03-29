from models import Fraccion, Lote, Manzana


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
