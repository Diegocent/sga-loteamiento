import sqlite3
import os

db_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'db.sqlite')
conn = sqlite3.connect(db_path)
c = conn.cursor()

out = []

out.append("=== VENTAS ===")
c.execute("SELECT id, numero_venta, forma_pago, precio, precio_neto, cantidad_cuotas, estado FROM ventas")
for r in c.fetchall():
    out.append(str(r))

out.append("\n=== VENTAS CONTADO (forma_pago like contado OR cantidad_cuotas=0) ===")
c.execute("SELECT id, numero_venta, forma_pago, precio, precio_neto, cantidad_cuotas, estado FROM ventas WHERE LOWER(forma_pago) LIKE '%contado%' OR cantidad_cuotas = 0")
for r in c.fetchall():
    out.append(str(r))

out.append("\n=== CUOTAS DE VENTAS CONTADO ===")
c.execute("SELECT v.id, v.forma_pago, q.id, q.numero_cuota, q.total, q.estado FROM ventas v LEFT JOIN cuotas q ON q.venta_id = v.id WHERE LOWER(v.forma_pago) LIKE '%contado%' OR v.cantidad_cuotas = 0")
for r in c.fetchall():
    out.append(str(r))

out.append("\n=== COBRANZAS TIPO CONTADO ===")
c.execute("SELECT id, venta_id, tipo_cobranza, concepto, total_cobrado, anulado FROM cobranzas WHERE tipo_cobranza = 'contado'")
for r in c.fetchall():
    out.append(str(r))

out.append("\n=== LOTES DE VENTAS CONTADO ===")
c.execute("SELECT v.id, v.lote_id, l.numero, m.numero as manzana, f.id as fraccion_id, f.numero as fraccion_num FROM ventas v JOIN lotes l ON l.id = v.lote_id JOIN manzanas m ON m.id = l.manzana_id JOIN fracciones f ON f.id = m.fraccion_id WHERE LOWER(v.forma_pago) LIKE '%contado%' OR v.cantidad_cuotas = 0")
for r in c.fetchall():
    out.append(str(r))

conn.close()

result = "\n".join(out)
with open("_db_result.txt", "w", encoding="utf-8") as f:
    f.write(result)
print("Done. Results written to _db_result.txt")
