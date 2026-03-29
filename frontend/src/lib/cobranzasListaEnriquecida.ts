/**
 * Si GET /cobranzas no trae cliente/ubicación (entrega/refuerzo), completa con GET /ventas/:id.
 * Si falta nuevo_saldo en entrega/refuerzo, completa con GET /cobranzas/saldo-operacion/:ventaId.
 */
import { apiService } from "@/services/api"

function tieneClienteVisible(c: { cliente_nombre?: string | null }): boolean {
  const n = c.cliente_nombre
  if (n == null || n === "") return false
  if (String(n).trim() === "—") return false
  return true
}

function tieneUbicacionVisible(c: { ubicacion?: string | null }): boolean {
  const u = c.ubicacion
  if (u == null || u === "") return false
  if (String(u).trim() === "—") return false
  return true
}

function tipoCobranzaNorm(c: { tipo_cobranza?: string | null }): string {
  return String(c.tipo_cobranza || "")
    .trim()
    .toLowerCase()
}

/** Igual que backend: si venía como "cuota" por defecto pero no hay cuota_id, inferir por concepto. */
export function esEntregaORefuerzoOContado(c: {
  tipo_cobranza?: string | null
  cuota_id?: number | null
  concepto?: string | null
}): boolean {
  const t = tipoCobranzaNorm(c)
  if (t === "entrega" || t === "refuerzo" || t === "contado") return true
  if (c.cuota_id != null && c.cuota_id !== "") return false
  const con = String(c.concepto || "").toLowerCase()
  if (con.includes("refuerzo")) return true
  if (con.includes("entrega")) return true
  if (con.includes("contado") || con.includes("pago al contado")) return true
  return false
}

function ubicacionDesdeVenta(v: any): string {
  const l = v.lote || {}
  const fr = v.fraccion || {}
  if (fr.numero != null && fr.nombre != null && l.manzana != null && l.numero != null) {
    return `${fr.numero} - ${fr.nombre} | Mz. ${l.manzana} | Lote ${l.numero}`
  }
  if (l.fraccion != null && l.fraccion_nombre != null && l.manzana != null && l.numero != null) {
    return `${l.fraccion} - ${l.fraccion_nombre} | Mz. ${l.manzana} | Lote ${l.numero}`
  }
  return ""
}

export async function enriquecerCobranzasDesdeVentas(rows: any[]): Promise<any[]> {
  const idsCliente = new Set<number>()
  const idsSaldo = new Set<number>()

  for (const c of rows) {
    const vid =
      c.venta_id != null && c.venta_id !== ""
        ? Number(c.venta_id)
        : NaN
    if (Number.isNaN(vid)) continue

    if (!tieneClienteVisible(c) || !tieneUbicacionVisible(c)) {
      idsCliente.add(vid)
    }

    const sinSaldo =
      c.nuevo_saldo === null ||
      c.nuevo_saldo === undefined ||
      (typeof c.nuevo_saldo === "number" && Number.isNaN(c.nuevo_saldo))
    if (esEntregaORefuerzoOContado(c) && sinSaldo) {
      idsSaldo.add(vid)
    }
  }

  if (idsCliente.size === 0 && idsSaldo.size === 0) return rows

  const ventasPorId = new Map<number, any>()
  const saldosPorVenta = new Map<number, number>()

  const tareas: Promise<void>[] = []

  for (const id of idsCliente) {
    tareas.push(
      (async () => {
        try {
          const v = await apiService.getVenta(id)
          ventasPorId.set(id, v)
        } catch {
          /* permiso o red */
        }
      })(),
    )
  }

  for (const id of idsSaldo) {
    tareas.push(
      (async () => {
        try {
          const r = (await apiService.getSaldoOperacionVenta(id)) as { saldo?: number | null }
          if (r != null && typeof r.saldo === "number" && !Number.isNaN(r.saldo)) {
            saldosPorVenta.set(id, r.saldo)
          }
        } catch {
          /* permiso o red */
        }
      })(),
    )
  }

  await Promise.all(tareas)

  return rows.map((c) => {
    const id =
      c.venta_id != null && c.venta_id !== ""
        ? Number(c.venta_id)
        : NaN
    if (Number.isNaN(id)) return c

    let out = { ...c }

    const completoUbic = tieneClienteVisible(c) && tieneUbicacionVisible(c)
    if (!completoUbic) {
      const v = ventasPorId.get(id)
      if (v) {
        const cliente = v.cliente
        const nombre = cliente
          ? `${cliente.nombre || ""} ${cliente.apellido || ""}`.trim()
          : ""
        const ubi = ubicacionDesdeVenta(v)
        out = {
          ...out,
          cliente_nombre: nombre || out.cliente_nombre,
          ubicacion: ubi || out.ubicacion,
          cliente_id: out.cliente_id ?? cliente?.id,
        }
      }
    }

    const sinSaldo =
      c.nuevo_saldo === null ||
      c.nuevo_saldo === undefined ||
      (typeof c.nuevo_saldo === "number" && Number.isNaN(c.nuevo_saldo))
    if (esEntregaORefuerzoOContado(c) && sinSaldo && saldosPorVenta.has(id)) {
      out = { ...out, nuevo_saldo: saldosPorVenta.get(id) }
    }

    return out
  })
}
