"""
Test directo del flujo de cobranzas para ventas al contado.
Simula la llamada al endpoint /api/cobranzas/cuotas-vencidas para ventas contado.
"""
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

os.environ['TESTING'] = '1'

from app import create_app
from models import db, Venta, Lote, Manzana, Fraccion, Cobranza

app = create_app()

with app.app_context():
    print("\n=== VENTAS AL CONTADO EN LA BD ===")
    ventas_contado = Venta.query.filter(
        db.func.lower(Venta.forma_pago) == 'contado'
    ).all()
    for v in ventas_contado:
        print(f"  Venta ID={v.id}, numero={v.numero_venta}, forma_pago='{v.forma_pago}', precio={v.precio}, precio_neto={v.precio_neto}, cuotas={v.cantidad_cuotas}, estado={v.estado}")
        lote = v.lote
        if lote:
            manz = lote.manzana
            frac = manz.fraccion if manz else None
            print(f"    Lote ID={lote.id}, numero={lote.numero}, manzana={manz.numero if manz else '?'}, fraccion_id={frac.id if frac else '?'}, fraccion_numero={frac.numero if frac else '?'}")
        print(f"    Cuotas en BD: {len(v.cuotas)}")
        # Check existing contado cobranzas
        cobs = Cobranza.query.filter_by(venta_id=v.id, tipo_cobranza='contado', anulado=False).all()
        print(f"    Cobranzas contado registradas: {len(cobs)}")

    print("\n=== SIMULACION get_cuotas_vencidas para venta contado ===")
    if ventas_contado:
        v = ventas_contado[0]
        lote = v.lote
        manz = lote.manzana if lote else None
        frac = manz.fraccion if manz else None
        if frac and manz and lote:
            print(f"  Buscando: fraccion_id={frac.id}, manzana={manz.numero}, lote_id={lote.id}")
            
            # Simular la logica del endpoint
            forma_pago_venta = (getattr(v, 'forma_pago', '') or '').strip().lower()
            print(f"  forma_pago detectada: '{forma_pago_venta}'")
            print(f"  Es contado? {forma_pago_venta == 'contado'}")
            
            ya_cobro_contado = Cobranza.query.filter_by(
                venta_id=v.id, tipo_cobranza='contado', anulado=False
            ).first() is not None
            print(f"  Ya cobrado contado? {ya_cobro_contado}")
            
            if not ya_cobro_contado:
                precio_neto = float(getattr(v, 'precio_neto', 0) or getattr(v, 'precio', 0) or 0)
                iva_pct = getattr(v, 'iva_porcentaje', 5) or 5
                print(f"  precio_neto={precio_neto}, iva_pct={iva_pct}")
                
                # from routes.cobranzas import _desglose_iva_monto_linea
                iva_total = precio_neto * 0.30 * (iva_pct / 100.0)
                capital = precio_neto - iva_total
                total = precio_neto  # total = capital + iva
                print(f"  Item contado: capital={capital:.2f}, iva={iva_total:.2f}, total={total:.2f}")
                
                item_contado = {
                    'id': 'contado',
                    'numero_cuota': 0,
                    'es_contado': True,
                    'capital': round(capital, 2),
                    'interes': 0,
                    'iva': round(iva_total, 2),
                    'total': round(total, 2),
                    'estado': 'Pendiente',
                }
                print(f"  Item a devolver: {item_contado}")
            else:
                print("  Ya se cobró, no se devuelve item pendiente")

    print("\n=== VERIFICACION DE ENDPOINT VIA TEST CLIENT ===")
    # Hacer login y llamar al endpoint real
    client = app.test_client()
    
    # Login
    login_resp = client.post('/api/auth/login', json={'usuario': 'admin', 'password': 'admin123'})
    print(f"  Login status: {login_resp.status_code}")
    if login_resp.status_code == 200:
        token = login_resp.get_json().get('token')
        headers = {'Authorization': f'Bearer {token}'}
        
        if ventas_contado:
            v = ventas_contado[0]
            lote = v.lote
            manz = lote.manzana if lote else None
            frac = manz.fraccion if manz else None
            if frac and manz and lote:
                url = f'/api/cobranzas/cuotas-vencidas?fraccion_id={frac.id}&manzana={manz.numero}&lote={lote.id}'
                print(f"  GET {url}")
                resp = client.get(url, headers=headers)
                print(f"  Status: {resp.status_code}")
                data = resp.get_json()
                print(f"  Cuotas devueltas: {data.get('cuotas', [])}")
                vdata = data.get('venta', {})
                print(f"  Venta forma_pago: {vdata.get('forma_pago') if vdata else 'N/A'}")
    else:
        print(f"  Login failed: {login_resp.get_json()}")

print("\nTest completado.")
