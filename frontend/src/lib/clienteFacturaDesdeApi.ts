export type ClienteFacturaPayload = {
  nombre: string
  apellido: string
  cedula?: string
  ruc?: string
  direccion?: string
  telefono?: string
  razonSocial?: string
}

function str(v: unknown): string {
  return String(v ?? "").trim()
}

/**
 * Origen: objeto `cliente` del API (`Cliente.to_dict()` en cobranzas / cuotas-vencidas).
 * Destino: payload esperado por `generarFacturaPreimpresa` / `buildLayoutFieldValuesPreimpresa`.
 */
export function clienteFacturaDesdeApi(cliente: unknown): ClienteFacturaPayload {
  if (!cliente || typeof cliente !== "object") {
    return { nombre: "", apellido: "" }
  }
  const c = cliente as Record<string, unknown>
  const rs = str(c.razon_social ?? c.razonSocial)
  const doc = str(c.cedula ?? c.ci)
  const ruc = str(c.ruc)
  const dir = str(c.direccion_particular ?? c.direccion ?? c.direccion_laboral)
  const tel = str(c.telefono_movil ?? c.telefono_particular ?? c.telefono_laboral ?? c.telefono)

  const out: ClienteFacturaPayload = {
    nombre: str(c.nombre),
    apellido: str(c.apellido),
  }
  if (doc) out.cedula = doc
  if (ruc) out.ruc = ruc
  if (dir) out.direccion = dir
  if (tel) out.telefono = tel
  if (rs) out.razonSocial = rs
  return out
}
