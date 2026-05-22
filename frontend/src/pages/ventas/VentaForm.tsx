"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Save, X, FileText, Edit, AlertCircle, CheckCircle2, Check, Receipt } from "lucide-react"
import { apiService } from "@/services/api"
import { DatosGeneralesTab } from "./tabs/DatosGeneralesTab"
import { DatosClienteTab } from "./tabs/DatosClienteTab"
import { PlanPagosTab } from "./tabs/PlanPagosTab"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert"

interface PermisosVentas {
  listar: boolean
  agregar: boolean
  ver: boolean
  editar: boolean
  eliminar: boolean
}

interface VentaFormProps {
  mode: "create" | "view" | "edit"
  ventaData?: any
  onClose: () => void
  onSave: () => void
  permisos?: PermisosVentas
}

export function VentaForm({ mode, ventaData, onClose, onSave, permisos }: VentaFormProps) {
  const [activeTab, setActiveTab] = useState("general")
  const [loading, setLoading] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [historialCambios, setHistorialCambios] = useState<any[]>([])
  const isViewMode = mode === "view" && !editMode
  const isEditMode = mode === "edit" || editMode

  const [datosGenerales, setDatosGenerales] = useState<any>({})
  const [datosCliente, setDatosCliente] = useState<any>({})
  const [datosPlanPagos, setDatosPlanPagos] = useState<any>({
    dia_vencimiento: 10,
  })
  const [updateConfirmOpen, setUpdateConfirmOpen] = useState(false)
  const [createConfirmOpen, setCreateConfirmOpen] = useState(false)
  
  // Notification state for toast
  const [notification, setNotification] = useState<{
    type: "success" | "error" | null;
    title?: string;
    message: string;
  }>({ type: null, message: "" });

  const showNotification = (
    type: "success" | "error",
    message?: string,
    title?: string
  ) => {
    if (type === "success") {
      setNotification({
        type,
        title: title ?? "Proceso Completado",
        message: message ?? "",
      });
    } else {
      setNotification({
        type,
        title: title ?? "Error",
        message: message ?? "",
      });
    }
    // Auto-hide after 5 seconds
    setTimeout(() => {
      setNotification({ type: null, message: "" });
    }, 5000);
  };

  const { register, watch, setValue, getValues } = useForm({
    defaultValues: {
      precio: 0,
      descuento: 0,
      refuerzo: 0,
      ivasCuotas: 5,  // Por defecto 5%
      formaPago: "Crédito",
      tipoLibreta: "Individual",
      porcentajeComision: 0,
      importeComision: 0,
      cuotasComision: "",
      porcentajeInteres: 0,
    },
  })

  useEffect(() => {
    if ((isViewMode || isEditMode) && ventaData) {
      cargarDatosVenta(ventaData)
      if (ventaData.id) {
        cargarHistorial(ventaData.id)
      }
    }
  }, [isViewMode, isEditMode, ventaData])

  const cargarHistorial = async (ventaId: number) => {
    try {
      const historial = await apiService.getHistorialVenta(ventaId) as any
      setHistorialCambios(historial.historial_cambios || [])
    } catch (error) {
      // Silenciar error si no hay historial
    }
  }

  const cargarDatosVenta = async (venta: any) => {
    try {
      setLoading(true)

      // Cargar detalles completos de la venta incluyendo cuotas, lote, cliente, vendedor
      const ventaCompleta = await apiService.getVenta(venta.id) as any

      // Usar datos del cliente que vienen en la venta completa
      const clienteData = ventaCompleta.cliente || venta.cliente || null

      // Usar datos del lote que vienen en la venta completa
      const loteData = ventaCompleta.lote || null
      const fraccionData = ventaCompleta.fraccion || null

      // Configurar datos generales
      setDatosGenerales({
        fraccion_id: loteData?.fraccion_id?.toString() || "",
        manzana: loteData?.manzana || "",
        lote_id: ventaCompleta.lote_id?.toString() || "",
        lote_estado: loteData?.estado || "",
        // Guardar el objeto completo del lote para el contrato (sobrescribe cualquier valor anterior)
        lote: loteData || null,
        // Datos adicionales del lote para el contrato
        cuentaCatastral: loteData?.cuenta_catastral || "",
        frente: loteData?.frente || 0,
        fondo: loteData?.fondo || 0,
        ladoA: loteData?.lado_a || 0,
        ladoB: loteData?.lado_b || 0,
        linderoNorte: loteData?.lindero_norte || "",
        linderoSur: loteData?.lindero_sur || "",
        linderoEste: loteData?.lindero_este || "",
        linderoOeste: loteData?.lindero_oeste || "",
        fraccionNombre: loteData?.fraccion_nombre || fraccionData?.nombre || "",
        fraccionNumero: loteData?.fraccion || fraccionData?.numero || "",
        manzanaNumero: loteData?.manzana || "",
        loteNumero: loteData?.numero || loteData?.lote || "",
        // Datos de fracción para el contrato
        distrito: fraccionData?.distrito || loteData?.distrito || "",
        numeroFinca: fraccionData?.numero_finca || loteData?.numero_finca || "",
        resolucionMunicipal: fraccionData?.resolucion_municipal || loteData?.resolucion_municipal || "",
        fechaResolucion: fraccionData?.fecha_resolucion || loteData?.fecha_resolucion || "",
        vendedor_id: ventaCompleta.vendedor_id?.toString() || "",
        precio: ventaCompleta.precio || 0,
        descuento_porcentaje: ventaCompleta.descuento_porcentaje || 0,  // Mantener para compatibilidad
        descuento_monto: ventaCompleta.descuento_monto || ventaCompleta.descuento_porcentaje || 0,  // Usar monto si existe
        iva_porcentaje: ventaCompleta.iva_porcentaje || 5,  // Por defecto 5%
        forma_pago: ventaCompleta.forma_pago === "Credito" ? "Crédito" : (ventaCompleta.forma_pago || "Crédito"),
        tipo_libreta: ventaCompleta.tipo_libreta || "Individual",
        plan_comision_id: ventaCompleta.plan_comision_id?.toString() || "",
        comision_porcentaje: ventaCompleta.comision_porcentaje || 0,
        importe_comision: ventaCompleta.importe_comision || 0,
        cuotas_comision: ventaCompleta.cuotas_comision || "",
        cobrar_interes: true,
        porcentaje_interes: ventaCompleta.porcentaje_interes || 0,
        iva_interes: ventaCompleta.iva_interes ?? true,
        precio_neto: ventaCompleta.precio_neto || 0,
        anticipo: ventaCompleta.anticipo || 0,
        refuerzo: ventaCompleta.refuerzo || 0,
        cantidad_refuerzos: ventaCompleta.cantidad_refuerzos ?? 0,
        monto_entrega: ventaCompleta.monto_entrega ?? 0,
        fecha_entrega: ventaCompleta.fecha_entrega || undefined,
        fecha_primer_refuerzo: ventaCompleta.fecha_primer_refuerzo || undefined,
        aplicar_descuento:
          (Number(ventaCompleta.descuento_monto) || Number(ventaCompleta.descuento_porcentaje) || 0) > 0,
      })

      // Configurar datos del cliente
      setDatosCliente(clienteData || {})

      // Configurar datos del plan de pagos
      // Usar los valores guardados en la venta, no extraer de las cuotas
      setDatosPlanPagos({
        cantidad_cuotas: ventaCompleta.cantidad_cuotas || ventaCompleta.cuotas?.length || 0,
        fecha_inicio: ventaCompleta.fecha_inicio || ventaCompleta.fecha || new Date().toISOString().split("T")[0],
        dia_vencimiento: ventaCompleta.dia_vencimiento ?? 10,
        cuotas: ventaCompleta.cuotas || [],
        // Incluir datos de interés para el cálculo de interés moratorio
        cobrar_interes: ventaCompleta.cobrar_interes || false,
        porcentaje_interes: ventaCompleta.porcentaje_interes || 0,
      })

      // Establecer valores en react-hook-form usando ventaCompleta
      setValue("precio", ventaCompleta.precio || 0)
      setValue("descuento", ventaCompleta.descuento_monto || ventaCompleta.descuento_porcentaje || 0)
      setValue("ivasCuotas", ventaCompleta.iva_porcentaje || 5)  // Por defecto 5%
      setValue("formaPago", ventaCompleta.forma_pago === "Credito" ? "Crédito" : (ventaCompleta.forma_pago || "Crédito"))
      setValue("tipoLibreta", ventaCompleta.tipo_libreta || "Individual")
      setValue("porcentajeComision", ventaCompleta.comision_porcentaje || 0)
      setValue("importeComision", ventaCompleta.importe_comision || 0)
      setValue("cuotasComision", ventaCompleta.cuotas_comision || "")
      setValue("porcentajeInteres", ventaCompleta.porcentaje_interes || 0)
      setValue("refuerzo", ventaCompleta.refuerzo || 0)
    } catch (error) {
      showNotification("error", "Error al cargar los datos de la venta", "Error")
    } finally {
      setLoading(false)
    }
  }

  const handleGuardarClick = () => {
    const formaPago = watch("formaPago")
    const precio = Number(watch("precio")) || 0
    if (precio <= 0) {
      showNotification("error", "Debe ingresar el precio de venta (debe ser mayor a cero).")
      return
    }

    // Validar campos requeridos
    if (!datosGenerales.lote_id) {
      showNotification("error", "Debe seleccionar un lote en Datos generales.")
      return
    }
    if (!datosCliente.id) {
      showNotification("error", "Debe seleccionar un cliente en la pestaña Cliente.")
      return
    }
    if (!datosGenerales.vendedor_id) {
      showNotification("error", "Debe seleccionar un vendedor en Datos generales.")
      return
    }
    if (!datosGenerales.plan_comision_id) {
      showNotification("error", "Debe seleccionar un plan de comisión en Datos generales.")
      return
    }

    if (formaPago !== "Contado") {
      const montoEntrega = Number(datosGenerales.monto_entrega) || 0
      const refuerzo = Number(watch("refuerzo")) || 0
      if (montoEntrega > precio) {
        showNotification("error", "El monto de entrega no puede ser mayor al precio")
        return
      }
      if (refuerzo > precio) {
        showNotification("error", "El monto de refuerzo anual no puede ser mayor al precio")
        return
      }
      const cantRef = Math.max(0, Math.floor(Number(datosGenerales.cantidad_refuerzos) || 0))
      if (refuerzo * cantRef > precio) {
        showNotification("error", "El total de refuerzos (refuerzo × cantidad) no puede ser mayor al precio")
        return
      }
      if (!datosPlanPagos.cantidad_cuotas || datosPlanPagos.cantidad_cuotas < 1) {
        showNotification("error", "En Plan de pagos: indique la cantidad de cuotas (al menos 1).")
        return
      }
      const fi = String(datosPlanPagos.fecha_inicio || "").trim()
      if (!fi) {
        showNotification("error", "En Plan de pagos: indique la fecha de inicio.")
        return
      }
      const diaV = Number(datosPlanPagos.dia_vencimiento)
      if (!Number.isFinite(diaV) || diaV < 1 || diaV > 31) {
        showNotification("error", "En Plan de pagos: indique el día de vencimiento (entre 1 y 31).")
        return
      }
    }
    const porcentajeInteres = Number(watch("porcentajeInteres")) || 0
    if (formaPago !== "Contado" && porcentajeInteres <= 0) {
      showNotification("error", "En Datos generales: seleccione el porcentaje de interés moratorio.")
      return
    }

    // Edición o alta: siempre confirmar en popup antes de persistir
    if (isEditMode && ventaData?.id) {
      setUpdateConfirmOpen(true)
    } else {
      setCreateConfirmOpen(true)
    }
  }

  const confirmCreateVenta = async () => {
    setCreateConfirmOpen(false)
    await guardarVenta()
  }

  const guardarVenta = async () => {
    try {
      setLoading(true)

      const payload = {
        fecha: new Date().toISOString().split("T")[0],

        // Datos generales
        lote_id: Number(datosGenerales.lote_id),
        cliente_id: datosCliente.id,
        vendedor_id: datosGenerales.vendedor_id ? Number.parseInt(datosGenerales.vendedor_id) : undefined,
        precio: Number(watch("precio")) || 0,
        descuento_porcentaje: 0,  // Ya no se usa porcentaje
        descuento_monto: Number(watch("descuento")) || 0,
        refuerzo: watch("formaPago") === "Contado" ? 0 : (Number(watch("refuerzo")) || 0),
        cantidad_refuerzos: watch("formaPago") === "Contado" ? 0 : Math.max(0, Math.floor(Number(datosGenerales.cantidad_refuerzos) || 0)),
        monto_entrega: watch("formaPago") === "Contado" ? 0 : (Number(datosGenerales.monto_entrega) || 0),
        fecha_primer_refuerzo: watch("formaPago") === "Contado" ? undefined : datosGenerales.fecha_primer_refuerzo,
        iva_porcentaje: Number(watch("ivasCuotas")) || 5,  // Por defecto 5%
        forma_pago: watch("formaPago") === "Crédito" ? "Credito" : "Contado",
        tipo_libreta: watch("tipoLibreta") || "Individual",

        // Datos de comisión
        plan_comision_id: datosGenerales.plan_comision_id
          ? Number.parseInt(datosGenerales.plan_comision_id)
          : undefined,
        comision_porcentaje: Number(watch("porcentajeComision")) || 0,
        cuotas_comision: watch("cuotasComision") || "",

        // Datos de intereses
        cobrar_interes: true,
        porcentaje_interes: Number(watch("porcentajeInteres")) || 0,
        iva_interes: datosGenerales.iva_interes ?? true,

        // Plan de pagos: solo cuando es Crédito
        cantidad_cuotas: watch("formaPago") === "Contado" ? 0 : (datosPlanPagos.cantidad_cuotas || 1),
        fecha_inicio: watch("formaPago") === "Contado" ? undefined : (datosPlanPagos.fecha_inicio || new Date().toISOString().split("T")[0]),
        dia_vencimiento: watch("formaPago") === "Contado" ? 1 : (datosPlanPagos.dia_vencimiento ?? 10),
        cuotas: watch("formaPago") === "Contado"
          ? undefined
          : (Array.isArray(datosPlanPagos.cuotas_preview)
            ? datosPlanPagos.cuotas_preview.map((cuota: any, index: number) => ({
                numero_cuota: cuota.numero_cuota ?? index + 1,
                fecha_vencimiento: cuota.fecha_vencimiento,
                capital: cuota.capital,
                interes: cuota.interes,
                iva: cuota.iva,
                total: cuota.total,
                saldo: cuota.total,
              }))
            : undefined),

        estado: "Vendido",
        fecha_entrega: (isEditMode && datosGenerales.fecha_entrega) ? datosGenerales.fecha_entrega : undefined,
      }

      // Llamar al API
      if (isEditMode && ventaData?.id) {
        await apiService.updateVenta(ventaData.id, payload)
        showNotification("success", "Venta actualizada correctamente")
        setTimeout(() => {
          onSave()
        }, 2000)
      } else {
        await apiService.createVenta(payload)
        showNotification("success", "Venta registrada correctamente")
        setTimeout(() => {
          onSave()
        }, 2000)
      }
    } catch (error: any) {
      showNotification("error", `Error al guardar la venta: ${error.message || "Error desconocido"}`)
    } finally {
      setLoading(false)
    }
  }

  const confirmUpdate = async () => {
    setUpdateConfirmOpen(false)
    await guardarVenta()
  }

  const imprimirContrato = async () => {
    try {
      const { generarContratoPersonalizado } = await import("@/lib/contratoGenerator");
      const valores = getValues();
      const formaPago = valores.formaPago || "Credito";
      const tipoContrato = formaPago === "Contado" ? "contado" : "credito";
      
      // Obtener datos de los estados locales
      const cliente = datosCliente.cliente || datosCliente || {};
      
      // Asegurar que el sexo se cargue correctamente desde el cliente
      // Si el cliente viene de la venta, puede estar en ventaData.cliente
      const clienteCompleto = ventaData?.cliente || cliente || {};
      const sexoCliente = clienteCompleto.sexo || cliente.sexo || datosCliente.sexo || "M";
      
      // Obtener datos del lote desde ventaData o datosGenerales
      const loteCompleto = ventaData?.lote || datosGenerales.lote || {};
      
      // Preparar datos de venta para el contrato
      const datosVenta = {
        numeroVenta: ventaData?.numero_venta || "",
        numeroContrato: ventaData?.numero_contrato || "", // Usar el número de contrato existente
        numero_contrato: ventaData?.numero_contrato || "", // También en formato snake_case
        fecha: valores.fecha || ventaData?.fecha || new Date().toISOString(),
        precio: valores.precio || datosGenerales.precio || 0,
        precio_neto: ventaData?.precio_neto || valores.precio || datosGenerales.precio || 0,
        enganche: valores.enganche || 0,
        cantidad_cuotas: valores.cantidad_cuotas || ventaData?.cantidad_cuotas || 0,
        cuotas: ventaData?.cuotas || [],
        cliente: {
          nombre: clienteCompleto.nombre || cliente.nombre || "",
          apellido: clienteCompleto.apellido || cliente.apellido || "",
          ci: clienteCompleto.ci || clienteCompleto.cedula || cliente.ci || cliente.cedula || "",
          sexo: sexoCliente,
          estado_civil: clienteCompleto.estado_civil || cliente.estado_civil || "",
          direccion: clienteCompleto.direccion_particular || clienteCompleto.direccion || cliente.direccion_particular || cliente.direccion || "",
          telefono: clienteCompleto.telefono_particular || clienteCompleto.telefono || clienteCompleto.telefono_movil || cliente.telefono_particular || cliente.telefono || cliente.telefono_movil || "",
        },
        lote: {
          numero: loteCompleto.numero || loteCompleto.lote || datosGenerales.loteNumero || "",
          cuenta_catastral: loteCompleto.cuenta_catastral || datosGenerales.cuentaCatastral || "",
          superficie: loteCompleto.superficie || (loteCompleto.frente && loteCompleto.fondo ? loteCompleto.frente * loteCompleto.fondo : 0),
          frente: loteCompleto.frente || datosGenerales.frente || 0,
          fondo: loteCompleto.fondo || datosGenerales.fondo || 0,
          lado_a: loteCompleto.lado_a || datosGenerales.ladoA || 0,
          lado_b: loteCompleto.lado_b || datosGenerales.ladoB || 0,
          lindero_norte: loteCompleto.lindero_norte || datosGenerales.linderoNorte || "",
          lindero_sur: loteCompleto.lindero_sur || datosGenerales.linderoSur || "",
          lindero_este: loteCompleto.lindero_este || datosGenerales.linderoEste || "",
          lindero_oeste: loteCompleto.lindero_oeste || datosGenerales.linderoOeste || "",
        },
        manzana: {
          numero: loteCompleto.manzana || datosGenerales.manzanaNumero || datosGenerales.manzana || "",
        },
        fraccion: {
          nombre: loteCompleto.fraccion_nombre || datosGenerales.fraccionNombre || ventaData?.fraccion?.nombre || "",
          numero: loteCompleto.fraccion || datosGenerales.fraccionNumero || ventaData?.fraccion?.numero || "",
          distrito: loteCompleto.distrito || datosGenerales.distrito || ventaData?.fraccion?.distrito || "",
          numero_finca: loteCompleto.numero_finca || datosGenerales.numeroFinca || ventaData?.fraccion?.numero_finca || "",
          resolucion_municipal: loteCompleto.resolucion_municipal || datosGenerales.resolucionMunicipal || ventaData?.fraccion?.resolucion_municipal || "",
          fecha_resolucion: loteCompleto.fecha_resolucion || datosGenerales.fechaResolucion || ventaData?.fraccion?.fecha_resolucion || "",
        },
        vendedor: {
          nombre: ventaData?.vendedor?.nombre || datosGenerales.vendedorNombre || "",
          ci: ventaData?.vendedor?.cedula || datosGenerales.vendedorCI || "",
          profesion: ventaData?.vendedor?.profesion || datosGenerales.vendedorProfesion || "Comerciante",
          estado_civil: ventaData?.vendedor?.estado_civil || datosGenerales.vendedorEstadoCivil || "casado",
          direccion: ventaData?.vendedor?.direccion || datosGenerales.vendedorDireccion || "Alberdi 678 c/ Haedo - Asunción",
        },
      };
      
      // Usar el número de contrato existente de la venta (ya asignado al crear la venta)
      datosVenta.numeroContrato = ventaData?.numero_contrato || datosVenta.numeroVenta;
      
      // Generar contrato (no genera nuevo número, usa el existente)
      const { generarContratoPersonalizadoReactPDF } = await import("@/lib/contratoGeneratorReactPDF");
      await generarContratoPersonalizadoReactPDF(datosVenta, tipoContrato);
    } catch (error: any) {
      showNotification("error", `Error al generar contrato: ${error.message || "Error desconocido"}`)
    }
  }

  const imprimirFactura = async () => {
    try {
      const venta = ventaData as any;
      const cliente = (venta?.cliente || datosCliente?.cliente || datosCliente) || {};
      const fechaEntrega = datosGenerales.fecha_entrega || venta?.fecha_entrega || new Date().toISOString().split("T")[0];
      const numeroFactura = venta?.numero_factura || `ENT-${venta?.numero_venta || "V"}-${fechaEntrega.replace(/-/g, "")}`;
      const { generarFacturaEntrega } = await import("@/lib/facturaGenerator");
      await generarFacturaEntrega({
        numeroFactura,
        fecha: fechaEntrega,
        cliente: {
          nombre: cliente.nombre || "",
          apellido: cliente.apellido || "",
          cedula: cliente.cedula || cliente.ci || "",
          ruc: cliente.ruc || undefined,
          direccion: cliente.direccion || cliente.direccion_particular,
        },
        venta: {
          numeroVenta: venta?.numero_venta || "",
          fraccion: venta?.lote?.fraccion_nombre || venta?.fraccion?.numero || datosGenerales.fraccionNumero,
          manzana: venta?.lote?.manzana || datosGenerales.manzana,
          lote: venta?.lote?.numero?.toString() || venta?.lote?.lote || datosGenerales.loteNumero,
        },
        total: venta?.precio_neto || datosGenerales.precio_neto || 0,
        formaPago: venta?.forma_pago === "Credito" ? "Crédito" : "Contado",
      });
    } catch (error: any) {
      showNotification("error", `Error al generar factura: ${error.message || "Error desconocido"}`);
    }
  };

  return (
    <div className="space-y-4">
      {loading && (
        <div className="fixed left-0 top-0 z-[210] h-1 w-full bg-primary/20">
          <div className="h-full w-1/3 animate-pulse bg-primary" />
        </div>
      )}
      {notification.type && (
        <div className="fixed top-4 right-4 z-[260] w-full max-w-sm px-4">
          <Alert
            className={
              notification.type === "success"
                ? "border border-green-600 bg-green-50"
                : undefined
            }
            variant={notification.type === "error" ? "destructive" : "default"}
          >
            {notification.type === "success" ? (
              <Check className="size-4 text-green-700" />
            ) : (
              <X className="size-4 text-destructive" />
            )}
            <AlertTitle>
              {notification.title ??
                (notification.type === "success" ? "Proceso Completado" : "Error")}
            </AlertTitle>
            <AlertDescription>{notification.message}</AlertDescription>
          </Alert>
        </div>
      )}
      
      {/* Confirmar nueva venta */}
      <Dialog
        open={createConfirmOpen}
        onOpenChange={(v) => (v ? setCreateConfirmOpen(true) : setCreateConfirmOpen(false))}
      >
        {createConfirmOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar nueva venta</DialogTitle>
              <DialogDescription>
                ¿Está seguro de que desea registrar esta venta? Los datos se guardarán en el sistema y se generará el plan de pagos si corresponde.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setCreateConfirmOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={() => void confirmCreateVenta()} disabled={loading}>
                  {loading ? "Guardando…" : "Sí, registrar venta"}
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {/* Update confirmation modal */}
      <Dialog
        open={updateConfirmOpen}
        onOpenChange={(v) => (v ? setUpdateConfirmOpen(true) : setUpdateConfirmOpen(false))}
      >
        {updateConfirmOpen && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Confirmar actualización</DialogTitle>
              <DialogDescription>
                ¿Está seguro de que desea guardar los cambios de esta venta?
              </DialogDescription>
            </DialogHeader>

            <DialogFooter>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setUpdateConfirmOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={confirmUpdate} disabled={loading}>
                  {loading ? "Guardando..." : "Sí, guardar cambios"}
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{isViewMode ? "Ver Venta" : "Nueva Venta"}</CardTitle>
              {isViewMode && ventaData && (
                <p className="text-sm text-muted-foreground mt-1">Número de venta: {ventaData.numero_venta}</p>
              )}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={onClose}>
                <X className="mr-2 h-4 w-4" />
                {isViewMode ? "Cerrar" : "Cancelar"}
              </Button>
              {isViewMode && (
                <>
                  <Button variant="outline" size="sm" onClick={() => setEditMode(true)}>
                    <Edit className="mr-2 h-4 w-4" />
                    Editar
                  </Button>
                  <Button variant="outline" size="sm" onClick={imprimirContrato}>
                    <FileText className="mr-2 h-4 w-4" />
                    Imprimir Contrato
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={imprimirFactura}
                    title={datosGenerales.fecha_entrega || ventaData?.fecha_entrega ? "Imprimir factura de entrega" : "Registre fecha de entrega para habilitar"}
                  >
                    <Receipt className="mr-2 h-4 w-4" />
                    Imprimir factura
                  </Button>
                </>
              )}
              {(isEditMode || mode === "create") && (
                <Button size="sm" onClick={handleGuardarClick} disabled={loading}>
                  <Save className="mr-2 h-4 w-4" />
                  Guardar
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className={watch("formaPago") === "Contado" ? "grid w-full grid-cols-2" : "grid w-full grid-cols-3"}>
          <TabsTrigger value="general">Datos Generales</TabsTrigger>
          <TabsTrigger value="cliente">Datos del Cliente</TabsTrigger>
          {watch("formaPago") !== "Contado" && (
            <TabsTrigger value="pagos">Plan de Pagos</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="general">
          <DatosGeneralesTab
            data={datosGenerales}
            onChange={setDatosGenerales}
            register={register}
            watch={watch}
            setValue={setValue}
            readOnly={isViewMode}
          />
        </TabsContent>

        <TabsContent value="cliente">
          <DatosClienteTab
            data={datosCliente}
            onChange={setDatosCliente}
            readOnly={isViewMode}
            onNotify={(type, message) => showNotification(type, message)}
          />
          {isViewMode && historialCambios.length > 0 && (
            <Card className="mt-4">
              <CardHeader>
                <CardTitle className="text-sm">Historial de Cambios de Cliente</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {historialCambios.map((h: any) => (
                    <div key={h.id} className="p-3 border rounded-md bg-muted/50">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-sm font-medium">
                            {h.cliente_anterior ? `${h.cliente_anterior.nombre} ${h.cliente_anterior.apellido}` : "N/A"} → {h.cliente_nuevo ? `${h.cliente_nuevo.nombre} ${h.cliente_nuevo.apellido}` : "N/A"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {h.fecha_cambio ? new Date(h.fecha_cambio).toLocaleString("es-PY") : ""}
                          </p>
                          {h.motivo && <p className="text-xs text-muted-foreground">Motivo: {h.motivo}</p>}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {h.usuario_cambio_nombre || "Sistema"}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {watch("formaPago") !== "Contado" && (
          <TabsContent value="pagos">
            <PlanPagosTab
              data={{
                ...datosPlanPagos,
                monto_entrega: datosGenerales.monto_entrega,
                fecha_entrega: datosGenerales.fecha_entrega,
                refuerzo: datosGenerales.refuerzo ?? watch("refuerzo"),
                cantidad_refuerzos: datosGenerales.cantidad_refuerzos ?? 0,
                fecha_primer_refuerzo: datosGenerales.fecha_primer_refuerzo,
              }} 
              onChange={(next) =>
                setDatosPlanPagos((prev: any) =>
                  typeof next === "function" ? next(prev) : { ...prev, ...next },
                )
              }
              datosFinancieros={{
                precio: Number(watch("precio")) || 0,
                descuento: Number(watch("descuento")) || 0,
                aplicarDescuento:
                  datosGenerales.aplicar_descuento === true ||
                  (datosGenerales.aplicar_descuento !== false && Number(watch("descuento")) > 0),
                ivasCuotas: Number(watch("ivasCuotas")) || 5,
                aplicarIva: Number(watch("ivasCuotas")) > 0,
                cobrarInteres: true,
                porcentajeInteres: Number(watch("porcentajeInteres")) || 0,
                ivasSobreIntereses: datosGenerales.iva_interes ?? true,
              }}
              readOnly={isViewMode} 
            />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
