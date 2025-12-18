"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { NumberInput } from "@/components/ui/number-input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { formatCurrency, formatNumber } from "@/lib/utils"
import { apiService } from "@/services/api"
import { showNotification } from "@/lib/notification"

interface DatosGeneralesTabProps {
  data: any
  onChange: (data: any) => void
  register: any
  watch: any
  setValue: any
  readOnly?: boolean
}

export function DatosGeneralesTab({
  data,
  onChange,
  register,
  watch,
  setValue,
  readOnly = false,
}: DatosGeneralesTabProps) {
  // Estados para catálogos
  const [fracciones, setFracciones] = useState<any[]>([])
  const [lotes, setLotes] = useState<any[]>([])
  const [vendedores, setVendedores] = useState<any[]>([])
  const [planesComision, setPlanesComision] = useState<any[]>([])
  const [intereses, setIntereses] = useState<Array<{ id: number; porcentaje: number; descripcion?: string }>>([])
  const [loteData, setLoteData] = useState<any>(null)
  const [historialLote, setHistorialLote] = useState<any>(null)

  // Estados de controles
  const [aplicarDescuento, setAplicarDescuento] = useState(false)
  const [aplicarIva, setAplicarIva] = useState(true)
  const [cobrarInteres, setCobrarInteres] = useState(false)
  const [ivasSobreIntereses, setIvasSobreIntereses] = useState(false)

  const precio = watch("precio")
  const descuento = watch("descuento")
  const ivasCuotas = watch("ivasCuotas")
  const porcentajeInteres = watch("porcentajeInteres")

  const calcularPrecioNeto = () => {
    let base = Number(precio) || 0

    // Aplicar descuento si corresponde (ahora es monto directo, no porcentaje)
    if (aplicarDescuento && descuento) {
      base = base - Number(descuento)
    }

    // Calcular intereses sobre la base
    let totalInteres = 0
    if (cobrarInteres && porcentajeInteres) {
      totalInteres = base * (Number(porcentajeInteres) / 100)
    }

    // IVA sobre intereses (si aplica)
    let ivaInteres = 0
    if (ivasSobreIntereses && totalInteres > 0) {
      ivaInteres = totalInteres * (Number(ivasCuotas) / 100)
    }

    // Precio neto = base (con descuento ya aplicado) + intereses + IVA sobre intereses
    return base + totalInteres + ivaInteres
  }

  const precioNeto = calcularPrecioNeto()

  // Cargar catálogos (también en modo readOnly para que los Select muestren valores)
  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const [fraccionesData, vendedoresData, planesData, interesesData] = await Promise.all([
          apiService.getFracciones(),
          apiService.getVendedores(),
          apiService.getTiposComision(),
          apiService.getIntereses(),
        ])
        setFracciones(fraccionesData as any[])
        setVendedores(vendedoresData as any[])
        setPlanesComision(planesData as any[])
        const interesesList = (interesesData && ((interesesData as { data?: Array<{ id: number; porcentaje: number; descripcion?: string }> }).data || interesesData)) || [];
        setIntereses(interesesList as Array<{ id: number; porcentaje: number; descripcion?: string }>)
      } catch (error) {
        // Error handling
      }
    }
    cargarDatos()
  }, [])

  // Cargar lotes cuando se selecciona fracción (también en modo readOnly para que el Select muestre el valor)
  useEffect(() => {
    const cargarLotes = async () => {
      if (data.fraccion_id) {
        try {
          const lotesData = await apiService.getLotes()
          const lotesFiltrados = (lotesData as any[]).filter(
            (lote: any) => lote.fraccion_id === Number.parseInt(data.fraccion_id),
          )
          setLotes(lotesFiltrados)
        } catch (error) {
          // Error handling
        }
      } else {
        // Si no hay fracción seleccionada, limpiar lotes
        setLotes([])
      }
    }
    cargarLotes()
  }, [data.fraccion_id])

  // Cargar datos del lote (en modo crear o ver)
  useEffect(() => {
    const cargarDatosLote = async () => {
      if (data.lote_id) {
        try {
          // Primero intentar buscar en la lista local
          let lote = lotes.find((l: any) => l.id === Number.parseInt(data.lote_id))
          
          // Si no está en la lista local (modo ver), cargar desde API
          if (!lote && readOnly) {
            try {
              lote = await apiService.getLote(Number.parseInt(data.lote_id)) as any
              
              // Si se cargó el lote desde la API y no hay fraccion_id establecido, establecerlo
              // para que los lotes se carguen y el Select pueda mostrar el valor
              if (lote && lote.fraccion_id && !data.fraccion_id) {
                onChange({
                  ...data,
                  fraccion_id: lote.fraccion_id.toString(),
                  manzana: lote.manzana || data.manzana,
                  lote: lote.numero || lote.lote || data.lote,
                })
              }
            } catch (e) {
              // Error handling
            }
          }
          
          if (lote) {
            setLoteData(lote)
            // Solo establecer precio si no estamos en modo ver
            if (lote.precio && !readOnly) {
              setValue("precio", lote.precio)
            }
          }
          
          // Cargar historial del lote
          try {
            const historial = await apiService.getHistorialLote(Number.parseInt(data.lote_id)) as any
            setHistorialLote(historial)
            
            // Actualizar el número de ventas en los datos
            if (historial && !readOnly) {
              onChange({
                ...data,
                numero_ventas_lote: historial.proximo_numero_venta || 0
              })
            }
          } catch (e) {
            // Error handling
          }
        } catch (error) {
          // Error handling
        }
      }
    }
    cargarDatosLote()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.lote_id, lotes, setValue, readOnly])

  // Autocompletar comisión cuando se selecciona plan
  useEffect(() => {
    if (data.plan_comision_id && !readOnly) {
      const plan = planesComision.find((p: any) => p.id.toString() === data.plan_comision_id)
      if (plan) {
        setValue("porcentajeComision", plan.porcentaje || 0)
        setValue("importeComision", precioNeto * ((plan.porcentaje || 0) / 100))
        setValue("cuotasComision", plan.cuotas || "")
      }
    }
  }, [data.plan_comision_id, planesComision, precioNeto, setValue, readOnly])

  // Actualizar importe comisión cuando cambia precio neto
  useEffect(() => {
    if (data.plan_comision_id) {
      const porcentaje = watch("porcentajeComision") || 0
      setValue("importeComision", precioNeto * (porcentaje / 100))
    }
  }, [precioNeto, data.plan_comision_id, watch, setValue])

  // Sincronizar estados con data prop
  useEffect(() => {
    if (data.descuento_porcentaje > 0) setAplicarDescuento(true)
    if (data.cobrar_interes) setCobrarInteres(true)
    if (data.iva_interes) setIvasSobreIntereses(true)
  }, [data])

  return (
    <div className="space-y-6">
      {/* Sección: Ubicación del Lote */}
      <Card>
        <CardHeader>
          <CardTitle>Ubicación del Lote</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label>Fracción <span className="text-red-500">*</span></Label>
              <Select
                value={data.fraccion_id || ""}
                onValueChange={(value) => {
                  onChange({ ...data, fraccion_id: value, lote_id: "" })
                  setLoteData(null)
                }}
                disabled={readOnly}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar" />
                </SelectTrigger>
                <SelectContent>
                  {fracciones.map((f: any) => (
                    <SelectItem key={f.id} value={f.id.toString()}>
                      {f.numero} - {f.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Manzana <span className="text-red-500">*</span></Label>
              <Input value={data.manzana || ""} readOnly placeholder="0" />
            </div>

            <div className="space-y-2">
              <Label>Lote <span className="text-red-500">*</span></Label>
              <Select
                value={data.lote_id?.toString() || ""}
                onValueChange={(value) => {
                  if (readOnly) return // No permitir cambios en modo readOnly
                  
                  const loteSeleccionado = lotes.find((l: any) => l.id.toString() === value)
                  
                  // Validar que el lote no esté vendido
                  if (loteSeleccionado && loteSeleccionado.estado && 
                      loteSeleccionado.estado.toLowerCase() === "vendido") {
                    showNotification("error", "Este lote no se encuentra disponible. Ya fue vendido.", "Lote No Disponible")
                    return
                  }
                  
                  onChange({
                    ...data,
                    lote_id: value,
                    manzana: loteSeleccionado?.manzana || "",
                    lote: loteSeleccionado?.numero || "",
                  })
                }}
                disabled={!data.fraccion_id || readOnly}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar" />
                </SelectTrigger>
                <SelectContent>
                  {lotes.map((l: any) => (
                    <SelectItem 
                      key={l.id} 
                      value={l.id.toString()}
                      disabled={l.estado?.toLowerCase() === "vendido"}
                      className={l.estado?.toLowerCase() === "vendido" ? "text-muted-foreground line-through" : ""}
                    >
                      Mz. {l.manzana} - Lote {l.numero} {l.estado?.toLowerCase() === "vendido" ? "(Vendido)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>N° venta</Label>
              <Input 
                value={historialLote?.proximo_numero_venta ?? data.numero_ventas_lote ?? 0} 
                readOnly 
                className="bg-muted font-semibold"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Estado del lote</Label>
              <Input value={loteData?.estado || data.lote_estado || ""} readOnly placeholder="Seleccione un lote" className="bg-muted" />
            </div>
            
            {historialLote && historialLote.total_ventas > 0 && (
              <div className="space-y-2">
                <Label>Ventas anteriores</Label>
                <Input 
                  value={`${historialLote.total_ventas} venta(s) registrada(s)`} 
                  readOnly 
                  className="bg-muted text-amber-600"
                />
              </div>
            )}
          </div>
          
          {/* Historial de dueños anteriores */}
          {historialLote && historialLote.historial && historialLote.historial.length > 0 && (
            <div className="mt-4 p-3 border rounded-md bg-amber-50">
              <Label className="text-amber-800 font-semibold">Historial del Lote (Dueños anteriores)</Label>
              <div className="mt-2 space-y-2">
                {historialLote.historial.map((h: any, index: number) => (
                  <div key={index} className="text-sm p-2 bg-white rounded border">
                    <div className="flex justify-between">
                      <span className="font-medium">Venta #{h.numero_venta}</span>
                      <span className={`px-2 py-0.5 rounded text-xs ${
                        h.estado === 'Recuperado' ? 'bg-red-100 text-red-700' : 
                        h.estado === 'Vendido' ? 'bg-green-100 text-green-700' : 
                        'bg-gray-100 text-gray-700'
                      }`}>
                        {h.estado}
                      </span>
                    </div>
                    <div className="text-muted-foreground">
                      <span>Cliente: {h.cliente_nombre || 'N/A'}</span>
                      {h.fecha && <span className="ml-4">Fecha: {new Date(h.fecha).toLocaleDateString('es-PY')}</span>}
                    </div>
                    {h.precio && (
                      <div className="text-muted-foreground">
                        Precio: {formatCurrency(h.precio)}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Información Financiera</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="precio">Precio <span className="text-red-500">*</span></Label>
              {readOnly ? (
                <Input id="precio" value={formatNumber(watch("precio") || 0)} readOnly />
              ) : (
                <NumberInput
                  id="precio"
                  placeholder="0"
                  value={watch("precio") || 0}
                  onChange={(value) => setValue("precio", value)}
                />
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="descuento">Descuento (Monto)</Label>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="aplicarDescuento"
                  checked={aplicarDescuento}
                  onCheckedChange={(checked) => {
                    setAplicarDescuento(checked as boolean)
                    if (!checked) setValue("descuento", 0)
                  }}
                  disabled={readOnly}
                />
                {readOnly ? (
                  <Input
                    id="descuento"
                    value={formatCurrency(watch("descuento") || 0)}
                    disabled={!aplicarDescuento || readOnly}
                  />
                ) : (
                  <NumberInput
                    id="descuento"
                    placeholder="0"
                    value={watch("descuento") || 0}
                    onChange={(value) => setValue("descuento", value)}
                    disabled={!aplicarDescuento || readOnly}
                  />
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>IVA sobre cuotas</Label>
              <div className="flex items-center gap-4">
                <Checkbox
                  id="aplicarIva"
                  checked={aplicarIva}
                  onCheckedChange={(checked) => {
                    setAplicarIva(checked as boolean)
                    if (!checked) setValue("ivasCuotas", 0)
                    else setValue("ivasCuotas", 5)  // Por defecto 5%
                  }}
                  disabled={readOnly}
                />
                <Select
                  value={String(watch("ivasCuotas"))}
                  onValueChange={(value) => setValue("ivasCuotas", Number(value))}
                  disabled={!aplicarIva || readOnly}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5">5%</SelectItem>
                    <SelectItem value="10">10%</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="precioNeto">Precio Neto</Label>
              <Input id="precioNeto" value={formatCurrency(precioNeto)} readOnly className="font-semibold" />
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label>Forma de pago <span className="text-red-500">*</span></Label>
            <RadioGroup
              value={watch("formaPago")}
              onValueChange={(value) => setValue("formaPago", value)}
              disabled={readOnly}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="Crédito" id="credito" />
                <Label htmlFor="credito">Crédito</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="Contado" id="contado" />
                <Label htmlFor="contado">Contado</Label>
              </div>
            </RadioGroup>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configuración Comercial</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Vendedor <span className="text-red-500">*</span></Label>
              <Select
                value={data.vendedor_id || ""}
                onValueChange={(value) => onChange({ ...data, vendedor_id: value })}
                disabled={readOnly}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar vendedor" />
                </SelectTrigger>
                <SelectContent>
                  {vendedores.map((v: any) => (
                    <SelectItem key={v.id} value={v.id.toString()}>
                      {v.nombre} {v.apellido || ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Plan de comisión <span className="text-red-500">*</span></Label>
              <Select
                value={data.plan_comision_id || ""}
                onValueChange={(value) => onChange({ ...data, plan_comision_id: value })}
                disabled={readOnly}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar plan" />
                </SelectTrigger>
                <SelectContent>
                  {planesComision.map((p: any) => (
                    <SelectItem key={p.id} value={p.id.toString()}>
                      {p.descripcion || p.codigo} ({p.porcentaje}%)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="porcentajeComision">% Comisión</Label>
              <Input id="porcentajeComision" value={formatNumber(watch("porcentajeComision") || 0)} readOnly />
            </div>
            <div className="space-y-2">
              <Label htmlFor="importeComision">Importe Comisión</Label>
              <Input id="importeComision" value={formatCurrency(watch("importeComision") || 0)} readOnly />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cuotasComision">Cuotas Comisión</Label>
              <Input id="cuotasComision" placeholder="1-2-3 (cuotas individuales)" {...register("cuotasComision")} readOnly={readOnly} />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configuración Adicional</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo de libreta <span className="text-red-500">*</span></Label>
            <RadioGroup
              value={watch("tipoLibreta")}
              onValueChange={(value) => setValue("tipoLibreta", value)}
              disabled={readOnly}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="Individual" id="individual" />
                <Label htmlFor="individual">Individual</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="Conjunta" id="conjunta" />
                <Label htmlFor="conjunta">Conjunta</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="cobrarInteres"
                checked={cobrarInteres}
                onCheckedChange={(checked) => {
                  setCobrarInteres(checked as boolean)
                  onChange({ ...data, cobrar_interes: checked as boolean })
                  if (!checked) {
                    setValue("porcentajeInteres", 0)
                  } else {
                    // Si hay intereses configurados, seleccionar el primero por defecto
                    if (intereses.length > 0) {
                      setValue("porcentajeInteres", intereses[0].porcentaje)
                    } else {
                      setValue("porcentajeInteres", 0)
                    }
                  }
                }}
                disabled={readOnly}
              />
              <Label htmlFor="cobrarInteres">Cobrar interés</Label>
              {cobrarInteres && (
                <div className="flex items-center gap-2 ml-4">
                  {readOnly ? (
                    <Input
                      id="porcentajeInteres"
                      value={formatNumber(watch("porcentajeInteres") || 0)}
                      className="w-32"
                      disabled={readOnly}
                    />
                  ) : (
                    <Select
                      value={String(watch("porcentajeInteres") || 0)}
                      onValueChange={(value) => setValue("porcentajeInteres", Number(value))}
                      disabled={readOnly}
                    >
                      <SelectTrigger className="w-32">
                        <SelectValue placeholder="Seleccionar interés" />
                      </SelectTrigger>
                      <SelectContent>
                        {intereses.map((interes) => (
                          <SelectItem key={interes.id} value={String(interes.porcentaje)}>
                            {interes.porcentaje}% {interes.descripcion ? `- ${interes.descripcion}` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              )}
            </div>

            {cobrarInteres && (
              <div className="flex items-center space-x-2 ml-6">
                <Checkbox
                  id="ivasSobreIntereses"
                  checked={ivasSobreIntereses}
                  onCheckedChange={(checked) => {
                    setIvasSobreIntereses(checked as boolean)
                    onChange({ ...data, iva_interes: checked as boolean })
                  }}
                  disabled={readOnly}
                />
                <Label htmlFor="ivasSobreIntereses">IVA sobre intereses</Label>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
