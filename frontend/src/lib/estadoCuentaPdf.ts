/**
 * Filas y cabecera para el PDF "Estado de cuenta" desde la venta cargada en cobranzas
 * (misma lógica que DialogCuotas: entrega con IVA, refuerzos con fechas).
 */
import { format } from "date-fns"
import { desgloseIvaMontoLinea } from "@/pages/ventas/tabs/planPagosCuotas"
import { parseLocalDate } from "@/lib/utils"

function formatFechaPagoPdf(val: unknown): string {
  if (val == null || val === "" || val === "-") return "-"
  const s = String(val)
  try {
    const d = parseLocalDate(s)
    if (!d) return s
    return format(d, "dd/MM/yyyy")
  } catch {
    return s
  }
}

function parseFechaLocal(fechaStr: string): Date {
  if (!fechaStr) return new Date()
  const s = String(fechaStr).split("T")[0]
  const parts = s.split("-")
  if (parts.length === 3) {
    return new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10))
  }
  return new Date(fechaStr)
}

function formatFechaISO(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

export function mesDesdeFechaVencimiento(fecha: string | undefined | null): string {
  if (!fecha) return "—"
  const d = parseFechaLocal(String(fecha))
  if (isNaN(d.getTime())) return "—"
  const meses = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"]
  return `${meses[d.getMonth()]}/${d.getFullYear()}`
}

/** Cabecera: venta, cuenta, manzana, lote (evita "undefined" en el PDF) */
export function cabeceraEstadoCuentaDesdeVenta(ventaData: any, clienteData: any) {
  const v = ventaData || {}
  const lote = v.lote || {}
  const manzana = lote.manzana != null && lote.manzana !== undefined ? String(lote.manzana) : ""
  const nLote = lote.numero != null && lote.numero !== undefined ? String(lote.numero) : ""
  const numeroVenta = v.numero_venta != null ? String(v.numero_venta) : ""
  const nombreCliente = clienteData
    ? `${clienteData.nombre || ""} ${clienteData.apellido || ""}`.trim() || clienteData.nombre || ""
    : ""
  return {
    nombreCliente,
    numeroVenta,
    cuenta: numeroVenta,
    manzana,
    lote: nLote,
  }
}

/**
 * Todas las obligaciones pendientes de la venta: cuotas API + refuerzos proyectados.
 * (ventaData.cuotas viene de getCuotasVencidas: entrega + cuotas mensuales pendientes.)
 */
export function construirFilasEstadoCuentaDesdeVenta(ventaData: any): any[] {
  const v = ventaData
  if (!v) return []

  /** Plan completo desde GET /cobranzas/estado-cuenta-detalle (pagadas + pendientes + fechas) */
  if (v.estado_cuenta_completo && Array.isArray(v.cuotas) && v.cuotas.length) {
    const cuotasUnicas = v.cuotas.reduce((acc: any[], cuota: any) => {
      if (!acc.find((c: any) => c.id === cuota.id)) acc.push(cuota)
      return acc
    }, [])
    return ordenarFilasPorFecha(cuotasUnicas)
  }

  let filas: any[] = []
  if (Array.isArray(v.cuotas) && v.cuotas.length) {
    const cuotasUnicas = v.cuotas.reduce((acc: any[], cuota: any) => {
      if (!acc.find((c: any) => c.id === cuota.id)) acc.push(cuota)
      return acc
    }, [])
    filas = cuotasUnicas
      .filter((c: any) => c.estado === "Pendiente" || c.estado === "Vencida")
      /** Si el backend ya marcó entrega cobrada pero el front tiene datos viejos, no listar entrega */
      .filter((c: any) => {
        const esEntrega = c.id === "entrega" || c.es_entrega
        if (esEntrega && v.ya_cobro_entrega) return false
        return true
      })
      .sort((a: any, b: any) => {
        const na = typeof a.numero_cuota === "number" ? a.numero_cuota : 9999
        const nb = typeof b.numero_cuota === "number" ? b.numero_cuota : 9999
        return na - nb
      })

    const montoEntrega = Number(v.monto_entrega) || 0
    const ivaPctVenta = Number(v.iva_porcentaje) || 5
    filas = filas.map((c: any) => {
      if (c.id !== "entrega" && !c.es_entrega) return c
      const monto = montoEntrega > 0 ? montoEntrega : Number(c.total) || 0
      const des = desgloseIvaMontoLinea(monto, ivaPctVenta)
      const fec = v.fecha_entrega || c.fecha_vencimiento || v.fecha
      return {
        ...c,
        capital: des.capital,
        iva: des.iva,
        total: des.total,
        saldo: des.total,
        fecha_vencimiento: fec ?? c.fecha_vencimiento,
      }
    })
  }

  const ivaPct = Number(v.iva_porcentaje) || 5
  const totalRef = Math.max(0, Math.floor(Number(v.cantidad_refuerzos) || 0))
  const pagados = Number(v.cantidad_refuerzos_pagados) || 0
  const pendientesRef = Math.max(0, totalRef - pagados)
  const montoRef = Number(v.refuerzo) || 0
  const fechaBaseStr = v.fecha_primer_refuerzo || v.fecha_inicio || v.fecha || ""
  for (let i = 0; i < pendientesRef; i++) {
    const n = pagados + i + 1
    const d = desgloseIvaMontoLinea(montoRef, ivaPct)
    let fechaRef: string | null = null
    if (fechaBaseStr) {
      const fb = parseFechaLocal(String(fechaBaseStr))
      const fd = new Date(fb.getFullYear() + (n - 1), fb.getMonth(), fb.getDate())
      fechaRef = formatFechaISO(fd)
    }
    filas.push({
      id: `refuerzo-pendiente-${n}`,
      numero_cuota: `Refuerzo ${n}`,
      fecha_vencimiento: fechaRef,
      capital: d.capital,
      interes: 0,
      iva: d.iva,
      total: d.total,
      estado: "Pendiente",
      saldo: d.total,
      es_refuerzo: true,
    })
  }

  return ordenarFilasPorFecha(filas)
}

/**
 * Suma cobrado real (entrega + refuerzos pagados + cuotas Pagada en el array) para el RESUMEN del PDF.
 * La tabla solo muestra pendientes; el total pagado no puede inferirse de esas filas.
 */
export function calcularTotalPagadoDesdeVenta(ventaData: any): number {
  const v = ventaData || {}
  const ivaPct = Number(v.iva_porcentaje) || 5
  let total = 0

  if (v.ya_cobro_entrega) {
    const m = Number(v.monto_entrega) || 0
    if (m > 0) total += desgloseIvaMontoLinea(m, ivaPct).total
  }

  const pagadosRef = Math.max(0, Number(v.cantidad_refuerzos_pagados) || 0)
  const mRef = Number(v.refuerzo) || 0
  if (pagadosRef > 0 && mRef > 0) {
    const dRef = desgloseIvaMontoLinea(mRef, ivaPct)
    total += pagadosRef * dRef.total
  }

  if (Array.isArray(v.cuotas)) {
    for (const c of v.cuotas) {
      if (c.estado === "Pagada" && c.id !== "entrega" && !c.es_entrega && !c.es_refuerzo) {
        total += Number(c.total) || 0
      }
    }
  }

  return total
}

function ordenarFilasPorFecha(filas: any[]): any[] {
  const ts = (c: any) => {
    const f = c.fecha_vencimiento
    if (!f) return Number.MAX_SAFE_INTEGER
    const t = parseFechaLocal(String(f).split("T")[0]).getTime()
    return isNaN(t) ? Number.MAX_SAFE_INTEGER : t
  }
  const rank = (c: any) => {
    if (c.id === "entrega" || c.es_entrega) return 0
    if (c.es_refuerzo) return 2
    return 1
  }
  return [...filas].sort((a, b) => {
    const ra = rank(a)
    const rb = rank(b)
    if (ra !== rb) return ra - rb
    return ts(a) - ts(b)
  })
}

/** Convierte a filas esperadas por generarEstadoCuenta (numero, mes, importe, …) */
export function mapearFilasParaPdfEstadoCuenta(filas: any[]) {
  return (filas || []).map((c) => {
    const estado = c.estado || "Pendiente"
    let numero: string | number = c.numero ?? c.numero_cuota ?? ""
    if (c.id === "entrega" || c.es_entrega) numero = "Entrega"
    if (c.es_refuerzo || (typeof c.id === "string" && String(c.id).startsWith("refuerzo-pendiente-"))) {
      numero = c.numero_cuota || "Refuerzo"
    }
    const importe = Number(c.importe ?? c.capital ?? 0)
    const interes = Number(c.interes ?? 0)
    const iva = Number(c.iva ?? 0)
    const total = Number(c.total ?? 0)
    const saldoRaw = c.saldo
    const saldo =
      saldoRaw !== undefined && saldoRaw !== null
        ? Number(saldoRaw)
        : estado === "Pagada"
          ? 0
          : total
    const mes = c.mes ?? mesDesdeFechaVencimiento(c.fecha_vencimiento)
    const fechaPagoRaw = c.fechaPago ?? c.fecha_pago
    let fechaPago: string
    if (estado === "Pagada" && fechaPagoRaw) {
      fechaPago = formatFechaPagoPdf(fechaPagoRaw)
    } else if (estado === "Pagada") {
      fechaPago = "-"
    } else {
      fechaPago = "-"
    }
    return {
      numero,
      mes,
      importe,
      interes,
      iva,
      total,
      fechaPago,
      estado,
      saldo,
    }
  })
}
