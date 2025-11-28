"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Separator } from "@/components/ui/separator"
import { formatCurrency } from "@/lib/utils"
import { apiService } from "@/services/api"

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
  const [loteData, setLoteData] = useState<any>(null)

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

    // Aplicar descuento si corresponde
    if (aplicarDescuento && descuento) {
      base = base - (base * Number(descuento)) / 100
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

  // Cargar catálogos
  useEffect(() => {
    const cargarDatos = async () => {
      if (!readOnly) {
        try {
          const [fraccionesData, vendedoresData, planesData] = await Promise.all([
            apiService.getFracciones(),
            apiService.getVendedores(),
            apiService.getTiposComision(),
          ])
          setFracciones(fraccionesData as any[])
          setVendedores(vendedoresData as any[])
          setPlanesComision(planesData as any[])
        } catch (error) {
          console.error("Error cargando catálogos:", error)
        }
      }
    }
    cargarDatos()
  }, [readOnly])

  // Cargar lotes cuando se selecciona fracción
  useEffect(() => {
    const cargarLotes = async () => {
      if (data.fraccion_id && !readOnly) {
        try {
          const lotesData = await apiService.getLotes()
          const lotesFiltrados = (lotesData as any[]).filter(
            (lote: any) => lote.fraccion_id === Number.parseInt(data.fraccion_id),
          )
          setLotes(lotesFiltrados)
        } catch (error) {
          console.error("Error cargando lotes:", error)
        }
      }
    }
    cargarLotes()
  }, [data.fraccion_id, readOnly])

  useEffect(() => {
    const cargarDatosLote = async () => {
      if (data.lote_id && !readOnly) {
        try {
          const lote = lotes.find((l: any) => l.id === Number.parseInt(data.lote_id))
          if (lote) {
            setLoteData(lote)
            if (lote.precio) {
              setValue("precio", lote.precio)
            }
          }
        } catch (error) {
          console.error("Error cargando datos del lote:", error)
        }
      }
    }
    cargarDatosLote()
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
              <Label>Fracción *</Label>
              {readOnly ? (
                <Input value={data.fraccion_id || ""} readOnly />
              ) : (
                <Select
                  value={data.fraccion_id || ""}
                  onValueChange={(value) => {
                    onChange({ ...data, fraccion_id: value, lote_id: "" })
                    setLoteData(null)
                  }}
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
              )}
            </div>

            <div className="space-y-2">
              <Label>Manzana *</Label>
              <Input value={data.manzana || ""} readOnly placeholder="0" />
            </div>

            <div className="space-y-2">
              <Label>Lote *</Label>
              {readOnly ? (
                <Input value={data.lote || ""} readOnly />
              ) : (
                <Select
                  value={data.lote_id?.toString() || ""}
                  onValueChange={(value) => {
                    const loteSeleccionado = lotes.find((l: any) => l.id.toString() === value)
                    onChange({
                      ...data,
                      lote_id: value,
                      manzana: loteSeleccionado?.manzana || "",
                      lote: loteSeleccionado?.numero || "",
                    })
                  }}
                  disabled={!data.fraccion_id}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar" />
                  </SelectTrigger>
                  <SelectContent>
                    {lotes.map((l: any) => (
                      <SelectItem key={l.id} value={l.id.toString()}>
                        Mz. {l.manzana} - Lote {l.numero}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="space-y-2">
              <Label>N° ventas</Label>
              <Input value="0" readOnly />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Estado del lote</Label>
            <Input value={loteData?.estado || ""} readOnly placeholder="Seleccione un lote" className="bg-muted" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Información Financiera</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="precio">Precio *</Label>
              <Input id="precio" type="number" placeholder="0" {...register("precio")} readOnly={readOnly} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="descuento">Descuento (%)</Label>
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
                <Input
                  id="descuento"
                  type="number"
                  placeholder="0"
                  disabled={!aplicarDescuento || readOnly}
                  {...register("descuento")}
                />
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
                    else setValue("ivasCuotas", 10)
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
            <Label>Forma de pago *</Label>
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
              <Label>Vendedor *</Label>
              {readOnly ? (
                <Input
                  value={
                    vendedores.find((v: any) => v.id.toString() === data.vendedor_id)?.nombre || data.vendedor_id || ""
                  }
                  readOnly
                />
              ) : (
                <Select
                  value={data.vendedor_id || ""}
                  onValueChange={(value) => onChange({ ...data, vendedor_id: value })}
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
              )}
            </div>

            <div className="space-y-2">
              <Label>Plan de comisión *</Label>
              {readOnly ? (
                <Input
                  value={
                    planesComision.find((p: any) => p.id.toString() === data.plan_comision_id)?.descripcion ||
                    data.plan_comision_id ||
                    ""
                  }
                  readOnly
                />
              ) : (
                <Select
                  value={data.plan_comision_id || ""}
                  onValueChange={(value) => onChange({ ...data, plan_comision_id: value })}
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
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="porcentajeComision">% Comisión</Label>
              <Input id="porcentajeComision" type="number" {...register("porcentajeComision")} readOnly />
            </div>
            <div className="space-y-2">
              <Label htmlFor="importeComision">Importe Comisión</Label>
              <Input id="importeComision" value={formatCurrency(watch("importeComision") || 0)} readOnly />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cuotasComision">Cuotas Comisión</Label>
              <Input id="cuotasComision" placeholder="1,2,3-6,10" {...register("cuotasComision")} readOnly={readOnly} />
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
            <Label>Tipo de libreta *</Label>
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
                  if (!checked) setValue("porcentajeInteres", 0)
                  else setValue("porcentajeInteres", 3)
                }}
                disabled={readOnly}
              />
              <Label htmlFor="cobrarInteres">Cobrar 3% interés</Label>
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
