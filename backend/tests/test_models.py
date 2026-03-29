from datetime import date

from models import Fraccion, Lote, Usuario, Venta


def test_usuario_password_hash_and_verify(app):
    user = Usuario(usuario="tester", nombre="Test User", nivel_acceso=1, activo=True)
    user.set_password("clave-segura")

    assert user.password_hash
    assert user.verify_password("clave-segura") is True
    assert user.verify_password("otra-clave") is False


def test_fraccion_to_dict_superficie_total_and_defaults(app):
    fraccion = Fraccion(
        numero="1",
        nombre="Fraccion Test",
        superficie_lotes=100.0,
        superficie_calles=50.0,
        superficie_plaza=25.0,
        activo=True,
    )

    data = fraccion.to_dict()
    assert data["superficie_total"] == 175.0
    assert data["comision_administracion_cuotas"] is None
    assert data["activo"] is True


def test_lote_calcular_superficie_regular_irregular(app):
    lote = Lote(
        manzana_id=1,
        numero=1,
        precio=1000,
        frente=10,
        fondo=12,
        lado_a=8,
        lado_b=10,
    )
    # (frente + fondo)/2 * (lado_a + lado_b)/2 = 11 * 9 = 99
    assert lote.calcular_superficie() == 99

    lote2 = Lote(manzana_id=1, numero=2, precio=1000, frente=10, fondo=12)
    assert lote2.calcular_superficie() == 120


def test_venta_to_dict_includes_entrega_and_refuerzo_date(app):
    venta = Venta(
        numero_venta="V-001",
        fecha=date(2026, 1, 1),
        lote_id=1,
        cliente_id=1,
        precio=100000,
        iva_porcentaje=5,
        forma_pago="Credito",
        cobrar_interes=True,
        porcentaje_interes=3,
        cantidad_cuotas=12,
        fecha_primer_refuerzo=date(2026, 12, 1),
        monto_entrega=5000,
    )

    data = venta.to_dict()
    assert data["monto_entrega"] == 5000
    assert data["fecha_primer_refuerzo"] == "2026-12-01"
