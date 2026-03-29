from models import Cliente, ConfiguracionSistema, Usuario, db


def test_auth_login_success(client):
    user = Usuario(
        usuario="login_user",
        nombre="Login User",
        cedula="CI-LOGIN-1",
        nivel_acceso=1,
        activo=True,
    )
    user.set_password("secreto123")
    db.session.add(user)
    db.session.commit()

    resp = client.post(
        "/api/auth/login",
        json={"usuario": "login_user", "password": "secreto123"},
    )
    assert resp.status_code == 200
    payload = resp.get_json()
    assert "token" in payload
    assert payload["usuario"]["usuario"] == "login_user"


def test_auth_me_requires_token(client):
    resp = client.get("/api/auth/me")
    assert resp.status_code in (401, 422)


def test_dashboard_estadisticas_no_500(client, auth_headers):
    resp = client.get("/api/dashboard/estadisticas", headers=auth_headers)
    assert resp.status_code == 200
    payload = resp.get_json()
    assert "total_lotes" in payload
    assert "ventas_recientes" in payload


def test_configuracion_sistema_get_put_and_numeradores(client, auth_headers):
    get_resp = client.get("/api/configuracion/sistema", headers=auth_headers)
    assert get_resp.status_code == 200

    put_resp = client.put(
        "/api/configuracion/sistema",
        json={
            "iva_cuotas": 10,
            "iva_intereses": 10,
            "numero_contrato_actual": "0000009",
            "numero_factura_actual": "001-001-0000009",
        },
        headers=auth_headers,
    )
    assert put_resp.status_code == 200

    next_factura = client.get("/api/configuracion/numerador-factura/siguiente", headers=auth_headers)
    assert next_factura.status_code == 200
    assert "siguiente_numero" in next_factura.get_json()

    next_contrato = client.get("/api/configuracion/numerador-contrato/siguiente", headers=auth_headers)
    assert next_contrato.status_code == 200
    assert "siguiente_numero" in next_contrato.get_json()


def test_reportes_get_endpoints_do_not_return_500(client, auth_headers):
    # Seed mínimo para endpoints que requieren cliente_id
    cliente = Cliente(
        nombre="Reporte",
        apellido="Cliente",
        cedula="CI-REP-1",
        telefono_movil="0981000011",
    )
    db.session.add(cliente)
    db.session.commit()

    routes = [
        "/api/reportes/estado-cuenta",
        "/api/reportes/clientes-atrasados",
        "/api/reportes/comision-vendedores",
        "/api/reportes/planilla-caja",
        "/api/reportes/saldo-fraccion",
        "/api/reportes/comparativo-cobranza",
        "/api/reportes/clientes-reclamo",
        "/api/reportes/registro-lotes",
        "/api/reportes/ventas-periodo",
        "/api/reportes/cobranzas-periodo",
        "/api/reportes/lotes-disponibles",
        "/api/reportes/consulta-transferencias",
        "/api/reportes/cobranzas-realizadas",
        "/api/reportes/consulta-vencimientos",
        "/api/reportes/rendicion-propietario",
        "/api/reportes/presupuesto-cobranza",
        "/api/reportes/clientes-por-fraccion",
        "/api/reportes/consulta-fracciones",
        "/api/reportes/cuadro-anual-ingresos",
        "/api/reportes/documentos-cobrar",
    ]
    query_map = {
        "/api/reportes/estado-cuenta": {"cliente_id": cliente.id},
    }
    allowed_status = {200, 400, 401, 403, 404, 422}

    unexpected = []
    for route in routes:
        resp = client.get(route, query_string=query_map.get(route, {}), headers=auth_headers)
        if resp.status_code not in allowed_status:
            unexpected.append((route, resp.status_code, resp.get_json()))

    assert unexpected == [], f"Reportes con estado inesperado: {unexpected}"
