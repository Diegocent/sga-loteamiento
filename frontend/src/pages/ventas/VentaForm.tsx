"use client"

import { useState, useEffect } from "react"
import { useForm } from "react-hook-form"
import { Card, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Save, X, FileText } from "lucide-react"
import { apiService } from "@/services/api"
import { showNotification } from "@/lib/notification"
import { DatosGeneralesTab } from "./tabs/DatosGeneralesTab"
import { DatosClienteTab } from "./tabs/DatosClienteTab"
import { PlanPagosTab } from "./tabs/PlanPagosTab"

interface VentaFormProps {
  mode: "create" | "view"
  ventaData?: any
  onClose: () => void
  onSave: () => void
}

export function VentaForm({ mode, ventaData, onClose, onSave }: VentaFormProps) {
  const [activeTab, setActiveTab] = useState("general")
  const [loading, setLoading] = useState(false)
  const isViewMode = mode === "view"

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
    if (isViewMode && ventaData) {
      cargarDatosVenta(ventaData)
    }
  }, [isViewMode, ventaData])

  const cargarDatosVenta = async (venta: any) => {
    try {
      setLoading(true)

      console.log("[v0] Cargando datos de venta:", venta)

      // Cargar detalles completos de la venta incluyendo cuotas
      const ventaCompleta = await apiService.getVenta(venta.id)

      // Cargar datos del cliente
      let clienteData = venta.cliente
      if (!clienteData && venta.cliente_id) {
        clienteData = await apiService.getCliente(venta.cliente_id)
      }

      // Cargar datos del lote
      let loteData = null
      if (venta.lote_id) {
        try {
          const lotes = await apiService.getLotes()
          loteData = lotes.find((l: any) => l.id === venta.lote_id)
        } catch (e) {
          console.error("Error cargando lote:", e)
        }
      }

      // Configurar datos generales
      setDatosGenerales({
        fraccion_id: loteData?.fraccion_id || "",
        manzana: loteData?.manzana || "",
        lote: loteData?.numero || "",
        lote_id: venta.lote_id,
        vendedor_id: venta.vendedor_id || "",
        precio: venta.precio || 0,
        descuento_porcentaje: venta.descuento_porcentaje || 0,
        iva_porcentaje: venta.iva_porcentaje || 10,
        forma_pago: venta.forma_pago || "Crédito",
        tipo_libreta: venta.tipo_libreta || "Individual",
        plan_comision_id: venta.plan_comision_id || "",
        comision_porcentaje: venta.comision_porcentaje || 0,
        importe_comision: venta.importe_comision || 0,
        cuotas_comision: venta.cuotas_comision || "",
        cobrar_interes: venta.cobrar_interes || false,
        porcentaje_interes: venta.porcentaje_interes || 0,
        iva_interes: venta.iva_interes || false,
        precio_neto: venta.precio_neto || 0,
      })

      // Configurar datos del cliente
      setDatosCliente(clienteData || {})

      // Configurar datos del plan de pagos
      setDatosPlanPagos({
        cantidad_cuotas: ventaCompleta.cantidad_cuotas || ventaCompleta.cuotas?.length || 0,
        fecha_inicio: venta.fecha_inicio || venta.fecha || new Date().toISOString().split("T")[0],
        dia_vencimiento:
          ventaCompleta.dia_vencimiento ||
          (ventaCompleta.cuotas?.[0]?.fecha_vencimiento
            ? new Date(ventaCompleta.cuotas[0].fecha_vencimiento).getDate()
            : 1),
        cuotas: ventaCompleta.cuotas || [],
      })

      // Establecer valores en react-hook-form
      setValue("precio", venta.precio || 0)
      setValue("descuento", venta.descuento_porcentaje || 0)
      setValue("ivasCuotas", venta.iva_porcentaje || 10)
      setValue("formaPago", venta.forma_pago || "Crédito")
      setValue("tipoLibreta", venta.tipo_libreta || "Individual")
      setValue("porcentajeComision", venta.comision_porcentaje || 0)
      setValue("importeComision", venta.importe_comision || 0)
      setValue("cuotasComision", venta.cuotas_comision || "")
      setValue("porcentajeInteres", venta.porcentaje_interes || 0)
    } catch (error) {
      console.error("Error cargando datos de venta:", error)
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

        estado: "Vendido",
      }

      console.log("[v0] Enviando venta al backend:", payload)

      // Llamar al API
      await apiService.createVenta(payload)

      showNotification("success", "Venta registrada correctamente", "Proceso Completado")
      onSave()
    } catch (error) {
      console.error("Error guardando venta:", error)
      showNotification("error", "Error al guardar la venta", "Error")
    } finally {
      setLoading(false)
    }
  }

  const imprimirContrato = () => {
    // Implementar generación de PDF
    console.log("Generar contrato PDF")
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
                <Button variant="outline" size="sm" onClick={imprimirContrato}>
                  <FileText className="mr-2 h-4 w-4" />
                  Imprimir Contrato
                </Button>
              )}
              {!isViewMode && (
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
        </TabsContent>

        <TabsContent value="pagos">
          <PlanPagosTab data={datosPlanPagos} onChange={setDatosPlanPagos} readOnly={isViewMode} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
