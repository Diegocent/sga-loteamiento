"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Save, X, FileText, Edit } from "lucide-react"
import { apiService } from "@/services/api"
import { showNotification } from "@/lib/notification"
import { DatosGeneralesTab } from "./tabs/DatosGeneralesTab"
import { DatosClienteTab } from "./tabs/DatosClienteTab"
import { PlanPagosTab } from "./tabs/PlanPagosTab"

interface VentaFormProps {
  mode: "create" | "view" | "edit"
  ventaData?: any
  onClose: () => void
  onSave: () => void
}

export function VentaForm({ mode, ventaData, onClose, onSave }: VentaFormProps) {
  const [activeTab, setActiveTab] = useState("general")
  const [loading, setLoading] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [historialCambios, setHistorialCambios] = useState<any[]>([])
  const isViewMode = mode === "view" && !editMode
  const isEditMode = mode === "edit" || editMode

  const [datosGenerales, setDatosGenerales] = useState<any>({})
  const [datosCliente, setDatosCliente] = useState<any>({})
  const [datosPlanPagos, setDatosPlanPagos] = useState<any>({})

  const { register, watch, setValue, getValues } = useForm({
    defaultValues: {
      precio: 0,
      descuento: 0,
      ivasCuotas: 10,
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

      // Configurar datos generales
      setDatosGenerales({
        fraccion_id: loteData?.fraccion_id?.toString() || "",
        manzana: loteData?.manzana || "",
        lote: loteData?.numero || loteData?.lote || "",
        lote_id: ventaCompleta.lote_id?.toString() || "",
        lote_estado: loteData?.estado || "",
        vendedor_id: ventaCompleta.vendedor_id?.toString() || "",
        precio: ventaCompleta.precio || 0,
        descuento_porcentaje: ventaCompleta.descuento_porcentaje || 0,
        iva_porcentaje: ventaCompleta.iva_porcentaje || 10,
        forma_pago: ventaCompleta.forma_pago === "Credito" ? "Crédito" : (ventaCompleta.forma_pago || "Crédito"),
        tipo_libreta: ventaCompleta.tipo_libreta || "Individual",
        plan_comision_id: ventaCompleta.plan_comision_id?.toString() || "",
        comision_porcentaje: ventaCompleta.comision_porcentaje || 0,
        importe_comision: ventaCompleta.importe_comision || 0,
        cuotas_comision: ventaCompleta.cuotas_comision || "",
        cobrar_interes: ventaCompleta.cobrar_interes || false,
        porcentaje_interes: ventaCompleta.porcentaje_interes || 0,
        iva_interes: ventaCompleta.iva_interes || false,
        precio_neto: ventaCompleta.precio_neto || 0,
      })

      // Configurar datos del cliente
      setDatosCliente(clienteData || {})

      // Configurar datos del plan de pagos
      // Usar los valores guardados en la venta, no extraer de las cuotas
      setDatosPlanPagos({
        cantidad_cuotas: ventaCompleta.cantidad_cuotas || ventaCompleta.cuotas?.length || 0,
        fecha_inicio: ventaCompleta.fecha_inicio || ventaCompleta.fecha || new Date().toISOString().split("T")[0],
        dia_vencimiento: ventaCompleta.dia_vencimiento || 1,
        cuotas: ventaCompleta.cuotas || [],
      })

      // Establecer valores en react-hook-form usando ventaCompleta
      setValue("precio", ventaCompleta.precio || 0)
      setValue("descuento", ventaCompleta.descuento_porcentaje || 0)
      setValue("ivasCuotas", ventaCompleta.iva_porcentaje || 10)
      setValue("formaPago", ventaCompleta.forma_pago === "Credito" ? "Crédito" : (ventaCompleta.forma_pago || "Crédito"))
      setValue("tipoLibreta", ventaCompleta.tipo_libreta || "Individual")
      setValue("porcentajeComision", ventaCompleta.comision_porcentaje || 0)
      setValue("importeComision", ventaCompleta.importe_comision || 0)
      setValue("cuotasComision", ventaCompleta.cuotas_comision || "")
      setValue("porcentajeInteres", ventaCompleta.porcentaje_interes || 0)
    } catch (error) {
      showNotification("error", "Error al cargar los datos de la venta", "Error")
    } finally {
      setLoading(false)
    }
  }

  const guardarVenta = async () => {
    try {
      setLoading(true)

      // Validar campos requeridos
      if (!datosGenerales.lote_id) {
        showNotification("error", "Debe seleccionar un lote", "Validación")
        return
      }
      if (!datosCliente.id) {
        showNotification("error", "Debe seleccionar un cliente", "Validación")
        return
      }
      if (!datosGenerales.vendedor_id) {
        showNotification("error", "Debe seleccionar un vendedor", "Validación")
        return
      }
      if (!datosGenerales.plan_comision_id) {
        showNotification("error", "Debe seleccionar un plan de comisión", "Validación")
        return
      }

      const payload = {
        fecha: new Date().toISOString().split("T")[0],

        // Datos generales
        lote_id: Number(datosGenerales.lote_id),
        cliente_id: datosCliente.id,
        vendedor_id: datosGenerales.vendedor_id ? Number.parseInt(datosGenerales.vendedor_id) : undefined,
        precio: Number(watch("precio")) || 0,
        descuento_porcentaje: Number(watch("descuento")) || 0,
        iva_porcentaje: Number(watch("ivasCuotas")) || 10,
        forma_pago: watch("formaPago") === "Crédito" ? "Credito" : "Contado",
        tipo_libreta: watch("tipoLibreta") || "Individual",

        // Datos de comisión
        plan_comision_id: datosGenerales.plan_comision_id
          ? Number.parseInt(datosGenerales.plan_comision_id)
          : undefined,
        comision_porcentaje: Number(watch("porcentajeComision")) || 0,
        cuotas_comision: watch("cuotasComision") || "",

        // Datos de intereses
        cobrar_interes: datosGenerales.cobrar_interes || false,
        porcentaje_interes: datosGenerales.cobrar_interes ? Number(watch("porcentajeInteres")) || 3 : 0,
        iva_interes: datosGenerales.iva_interes || false,

        // Datos del plan de pagos
        cantidad_cuotas: datosPlanPagos.cantidad_cuotas || 1,
        fecha_inicio: datosPlanPagos.fecha_inicio || new Date().toISOString().split("T")[0],
        dia_vencimiento: datosPlanPagos.dia_vencimiento || 1,
        cuotas: Array.isArray(datosPlanPagos.cuotas_preview)
          ? datosPlanPagos.cuotas_preview.map((cuota: any, index: number) => ({
              numero_cuota: cuota.numero_cuota ?? index + 1,
              fecha_vencimiento: cuota.fecha_vencimiento,
              capital: cuota.capital,
              interes: cuota.interes,
              iva: cuota.iva,
              total: cuota.total,
              saldo: cuota.total,
            }))
          : undefined,

        estado: "Vendido",
      }

      // Llamar al API
      if (isEditMode && ventaData?.id) {
        await apiService.updateVenta(ventaData.id, payload)
        showNotification("success", "Venta actualizada correctamente", "Proceso Completado")
      } else {
        await apiService.createVenta(payload)
        showNotification("success", "Venta registrada correctamente", "Proceso Completado")
      }
      onSave()
    } catch (error) {
      showNotification("error", "Error al guardar la venta", "Error")
    } finally {
      setLoading(false)
    }
  }

  const imprimirContrato = async () => {
    try {
      const { generarContratoPersonalizado } = await import("@/lib/contratoGenerator");
      const valores = getValues();
      const formaPago = valores.formaPago || "Credito";
      const tipoContrato = formaPago === "Contado" ? "contado" : "credito";
      
      // Obtener datos de los estados locales
      const cliente = datosCliente.cliente || {};
      const lote = datosGenerales.lote || {};
      
      // Preparar datos de venta para el contrato
      const datosVenta = {
        numeroVenta: ventaData?.numero_venta || "",
        fecha: valores.fecha || ventaData?.fecha || new Date().toISOString(),
        precio: valores.precio || datosGenerales.precio || 0,
        cliente: {
          nombre: cliente.nombre || datosCliente.nombre || "",
          apellido: cliente.apellido || datosCliente.apellido || "",
          ci: cliente.ci || datosCliente.ci || "",
          sexo: cliente.sexo || datosCliente.sexo || "M",
        },
        lote: {
          numero: lote.numero || datosGenerales.loteNumero || "",
        },
        manzana: {
          numero: lote.manzana?.numero || datosGenerales.manzanaNumero || "",
        },
        fraccion: {
          nombre: lote.manzana?.fraccion?.nombre || datosGenerales.fraccionNombre || "",
          numero: lote.manzana?.fraccion?.numero || datosGenerales.fraccionNumero || "",
        },
      };
      
      await generarContratoPersonalizado(datosVenta, tipoContrato);
    } catch (error: any) {
      alert(`Error al generar contrato: ${error.message || "Error desconocido"}`);
    }
  }

  return (
    <div className="space-y-4">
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
                </>
              )}
              {(isEditMode || mode === "create") && (
                <Button size="sm" onClick={guardarVenta} disabled={loading}>
                  <Save className="mr-2 h-4 w-4" />
                  Guardar
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="general">Datos Generales</TabsTrigger>
          <TabsTrigger value="cliente">Datos del Cliente</TabsTrigger>
          <TabsTrigger value="pagos">Plan de Pagos</TabsTrigger>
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
          <DatosClienteTab data={datosCliente} onChange={setDatosCliente} readOnly={isViewMode} />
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

        <TabsContent value="pagos">
          <PlanPagosTab 
            data={datosPlanPagos} 
            onChange={setDatosPlanPagos} 
            datosFinancieros={{
              precio: Number(watch("precio")) || 0,
              descuento: Number(watch("descuento")) || 0,
              aplicarDescuento: Number(watch("descuento")) > 0,
              ivasCuotas: Number(watch("ivasCuotas")) || 10,
              aplicarIva: Number(watch("ivasCuotas")) > 0,
              cobrarInteres: datosGenerales.cobrar_interes || false,
              porcentajeInteres: Number(watch("porcentajeInteres")) || 0,
              ivasSobreIntereses: datosGenerales.iva_interes || false,
            }}
            readOnly={isViewMode} 
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
