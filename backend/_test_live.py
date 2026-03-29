"""
Test el endpoint de cuotas-vencidas directamente con el servidor corriendo en el puerto 5000.
"""
import urllib.request
import json
import sys

BASE_URL = "http://localhost:5000"

def post_json(url, data):
    payload = json.dumps(data).encode('utf-8')
    req = urllib.request.Request(url, data=payload, headers={'Content-Type': 'application/json'}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())
    except Exception as ex:
        return None, str(ex)

def get_json(url, token):
    req = urllib.request.Request(url, headers={'Authorization': f'Bearer {token}'})
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            return resp.status, json.loads(resp.read())
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read())
    except Exception as ex:
        return None, str(ex)

results = []

# 1. Health check
try:
    with urllib.request.urlopen(f"{BASE_URL}/api/health", timeout=3) as r:
        results.append(f"Health: OK ({r.status})")
except Exception as e:
    results.append(f"Health: FALLO - backend no está corriendo? {e}")
    with open("_live_test_result.txt", "w") as f:
        f.write("\n".join(results))
    sys.exit(1)

# 2. Login - probar distintas credenciales
for creds in [('admin', 'admin123'), ('admin', 'Admin123'), ('admin', ' admin123')]:
    status, data = post_json(f"{BASE_URL}/api/auth/login", {'usuario': creds[0], 'password': creds[1]})
    results.append(f"Login {creds}: status={status}, success={'token' in str(data)}")
    if 'token' in str(data):
        TOKEN = data.get('token') or data.get('access_token')
        results.append(f"Token obtenido: {TOKEN[:30]}...")
        break
else:
    results.append("LOGIN FALLO con todas las credenciales")
    with open("_live_test_result.txt", "w") as f:
        f.write("\n".join(results))
    sys.exit(1)

# 3. Obtener ventas para encontrar las contado
status, ventas = get_json(f"{BASE_URL}/api/ventas", TOKEN)
results.append(f"\nGET /api/ventas: status={status}, cantidad={len(ventas) if isinstance(ventas, list) else '?'}")
ventas_contado = [v for v in ventas if str(v.get('forma_pago','')).lower() == 'contado'] if isinstance(ventas, list) else []
results.append(f"Ventas contado encontradas: {len(ventas_contado)}")
for v in ventas_contado:
    results.append(f"  ID={v['id']}, numero={v['numero_venta']}, precio_neto={v.get('precio_neto')}, cuotas={v.get('cantidad_cuotas')}")

# 4. Para cada venta contado obtener cuotas-vencidas
if ventas_contado:
    v = ventas_contado[0]
    vid = v['id']
    # Obtener detalle de la venta para saber lote/manzana/fraccion
    status2, vd = get_json(f"{BASE_URL}/api/ventas/{vid}", TOKEN)
    results.append(f"\nGET /api/ventas/{vid}: status={status2}")
    lote = vd.get('lote', {}) if isinstance(vd, dict) else {}
    fraccion_id = lote.get('fraccion_id')
    manzana = lote.get('manzana')
    lote_id = lote.get('id')
    results.append(f"  lote: fraccion_id={fraccion_id}, manzana={manzana}, lote_id={lote_id}")
    
    if fraccion_id and manzana and lote_id:
        url3 = f"{BASE_URL}/api/cobranzas/cuotas-vencidas?fraccion_id={fraccion_id}&manzana={manzana}&lote={lote_id}"
        results.append(f"\nGET {url3}")
        status3, resp3 = get_json(url3, TOKEN)
        results.append(f"Status: {status3}")
        if isinstance(resp3, dict):
            cuotas = resp3.get('cuotas', [])
            venta_resp = resp3.get('venta', {})
            results.append(f"Cuotas devueltas: {len(cuotas)}")
            for c in cuotas:
                results.append(f"  {c}")
            results.append(f"Venta forma_pago: {venta_resp.get('forma_pago') if venta_resp else 'N/A'}")
        else:
            results.append(f"Respuesta: {resp3}")

with open("_live_test_result.txt", "w", encoding="utf-8") as f:
    f.write("\n".join(results))
print("Test completado. Ver _live_test_result.txt")
