# DOCUMENTACION

## Estructura del Proyecto

- `frontend/`: app React (Vite + Tauri), pantallas de ventas, cobranzas, reportes y catálogos.
- `frontend/src/lib/clienteFacturaDesdeApi.ts`: mapeo del objeto `cliente` del API al PDF de factura preimpresa tras registrar cobranza.
- `backend/`: API Flask + SQLAlchemy.
- `backend/routes/`: endpoints por módulo (`ventas.py`, `cobranzas.py`, `reportes.py`, `catalogos.py`, etc.).
- `backend/models.py`: modelos y mapeo de tablas.
- `backend/migrate_*.py`: scripts de migración incremental para SQLite.
- `backend/run_all_schema_migrations.py`: ejecuta todas las migraciones de esquema.

## Base de Datos (SQLite)

### Tabla `ventas`

Campos relevantes agregados/activos en este ciclo:

- `monto_entrega` (REAL): entrega inicial.
- `refuerzo` (REAL): monto de refuerzo anual.
- `cantidad_refuerzos` (INTEGER): cantidad de refuerzos.
- `fecha_entrega` (DATE): fecha de entrega.
- `fecha_primer_refuerzo` (DATE): fecha base para vencimiento de refuerzos.

Notas:

- `anticipo` queda deprecado a nivel funcional (se usa `monto_entrega`).
- En ventas al contado se envía `cantidad_cuotas=0` y no se generan cuotas.

### Tabla `clientes`

- `ruc` (VARCHAR, opcional): en la factura preimpresa sólo se imprime el **valor** del documento (prioridad RUC; si no hay, cédula); el talón ya tiene impresas las leyendas RUC/CI, no se repiten en el PDF.
- **Campos opcionales unificados (venta y catálogo)**: los únicos obligatorios para alta/edición de cliente son `nombre` y la **cédula**. `apellido`, `pais`, `estado_civil`, `sexo`, `titulo`, `notas`, direcciones y teléfonos son opcionales tanto en la pantalla de Venta como en la pantalla de Catálogo (Base de datos → Clientes).
  - `nombre` y `apellido` son `NOT NULL` en la BD: si llegan vacíos/`null` se persisten como cadena vacía `""` (sin requerir migración). El resto de los opcionales se guardan como `NULL` cuando vienen vacíos.
  - Backend: `backend/routes/catalogos.py` normaliza con `_optional_client_str` (lista `OPTIONAL_CLIENT_TEXT_KEYS`, ahora incluye `titulo`, `notas`, `estado_civil`, `sexo`, `cedula`) y con `NOT_NULL_CLIENT_TEXT_KEYS` para `nombre`/`apellido`. Aplica tanto en `create_cliente` como en `update_cliente`.
  - `sexo`: se normaliza a `masculino`/`femenino`; al cargar registros antiguos con `M`/`F` se convierten al leer (`normalizarSexoCliente` en `ClientesTab.tsx`) para que el `<select>` recupere el valor correctamente al editar.

### Tabla `cobranzas`

Cambios relevantes:

- `cuota_id` permitido en `NULL` para cobranzas de tipo `entrega` y `refuerzo`.
- Campos de soporte ya contemplados en el esquema:
  - `venta_id`, `tipo_cobranza`, `comision_administrativa`, `numero_factura`,
  - `descuento_capital`, `descuento_interes`, `subtotal`,
  - `iva_cobrado`, `interes_cobrado`, `otros_cargos`,
  - `anulado`, `fecha_anulacion`, `usuario_anula_id`,
  - `desglose_cuotas_json` (detalle por cuota para anulación consistente en cobranzas múltiples).

### Cobranzas: concepto generado automáticamente

El texto del campo "Concepto" se arma con `frontend/src/lib/cobranzaConcepto.ts → generarConceptoCobranza`:

- **Entrega**: `Pago entrega inicial por el Lote X Manzana Y Fracción Z`
- **Contado**: `Pago por el lote X Manzana Y Fracción Z`
- **Cuota única**: `Pago Cuota N° n/total Lote X Manzana Y Fracción Z mes MM/YYYY`
- **Varias cuotas**: `Pago Cuotas N°1 del MM/YYYY, N°2 del MM/YYYY [- adelanto cuota N] Lote X Manzana Y Fracción Z` (sin "mes" al final).
- **Refuerzo único / múltiples**: misma estructura que cuotas pero con `Refuerzo`/`Refuerzos`.
- **Mezclas (entrega + cuota, cuota + refuerzo)**: los bloques se concatenan con ` y `, la cola `Lote/Manzana/Fracción` aparece una sola vez al final.
- **Cierre fijo**: todos los conceptos guardados/impresos terminan en ` — Propiedad del Sr. Antonio Mendieta` (también aplicado en backend al persistir).

El usuario sigue pudiendo editar el texto manualmente desde el input "Concepto".

### Cobranzas: saldo histórico vs saldo actual

- `nuevo_saldo` se conserva como histórico de la operación (snapshot del recibo).
- En el detalle de cuotas (cobro y estado de cuenta PDF), cada cuota incluye `total_programado`: total de la línea **sin mora**. El frontend lo usa cuando la fecha de cobro no dispara mora (mismo mes calendario que el vencimiento o anterior) para desglosar capital e IVA de forma que la suma coincida con ese monto.
- `GET /api/cobranzas` expone además `saldo_operacion_actual` como saldo pendiente vigente de la venta.
- `PATCH /api/cobranzas/actualizar-numero-factura` actualiza `numero_factura` en un lote de cobranzas del mismo uso (corrige papel atascado u otro salto manual); valida unicidad ante facturas ya usadas por otras cobranzas.
- `GET /api/cierre-caja/pendientes` y `POST /api/cierre-caja` consideran pendientes solo cobranzas sin planilla y no anuladas.
- **Saldo y estado de cuota tras cobro**: el saldo se recalcula como `costo_canónico − cobrado_acumulado`. La mora vigente se cobra en el momento del pago, **no se acumula como deuda residual**. Si lo cobrado en una cuota cubre el costo canónico, la cuota queda en `Pagada` con `saldo = 0`.
- **Auto-healing**: `GET /api/cobranzas/cuotas-vencidas` y el detalle del estado de cuenta detectan cuotas con datos viejos (saldo residual por bugs históricos de generación) y, si lo cobrado ya cubre el costo canónico, marcan la cuota como `Pagada` y normalizan el saldo a `0` en BD.
- **Normalización al cobrar**: tanto `POST /api/cobranzas` (tipo cuota) como `POST /api/cobranzas/registrar-multiple` sincronizan `cuota.total` y `cuota.saldo` con el costo canónico (más mora si aplica) **antes** de aplicar el pago, descontando lo previamente cobrado, para que un pago correcto siempre marque la cuota como `Pagada`.
- **PDF Estado de cuenta** (cuando la venta trae plan completo, pagadas + pendientes): en el RESUMEN del PDF, *Total Importe*, *Total Interés*, *Total IVA* y **Total Cuotas** se calculan sobre **todas las filas** del listado (importe + interés + IVA = total de cada línea). **Total Pagado** es la suma del total de las filas marcadas como pagadas. **Total Adeudado** = máximo entre 0 y (**Total Cuotas − Total Pagado**). Si solo se listan líneas pendientes (`estado_cuenta_completo` ausente), el comportamiento anterior se mantiene para el adeudado como suma de saldos pendientes cuando no hay override del backend.

## Fórmula de Cálculo

### Venta

- Capital para cuotas = `precio - descuento - monto_entrega - (refuerzo * cantidad_refuerzos)`.
- IVA en cuotas bajo regla 70/30:
  - Base gravada = 30% del monto.
  - IVA = base gravada * porcentaje IVA de la venta (5% o 10%).
  - En el plan simulado (`planPagosCuotas.ts`), cada línea sin mora usa el **monto entero por cuota** y `desgloseIvaMontoLinea` para que capital + IVA = total de la cuota; el moratorio se calcula sobre esa base y el IVA de interés se suma aparte.
- Entrega y refuerzo consideran IVA con la misma lógica 70/30.
- En vista de venta (solo lectura), el calendario del plan recalcula filas Pendiente/Vencida con la misma función para no depender de capital/IVA incoherentes guardados en BD en versiones anteriores.
- En cobranzas, el costo de cada cuota es **canónico**: `(precio − descuento − monto_entrega − refuerzo × cantidad_refuerzos) / cantidad_cuotas`. `_costo_canonico_linea_cuota` es la fuente de verdad; los valores stale en `cuota.capital`, `cuota.iva`, `cuota.total` se ignoran. Sobre ese costo se aplica la regla 70/30 para capital e IVA, y el interés moratorio (con su IVA cuando `iva_interes` está activo) se suma aparte **solo si la fecha de cobro cae en un mes calendario estrictamente posterior al mes del vencimiento** (pagar en el mismo mes que el vencimiento no genera mora aunque el día de pago sea después del día de vencimiento). En un cobro múltiple, cada línea se evalúa contra su propia `fecha_vencimiento`. El IVA mostrado en pantalla y PDF incluye el IVA sobre interés cuando aplica.

### Intereses moratorios (ACUMULATIVO por meses de atraso)

- Interés moratorio por porcentaje configurado en la venta.
- **Gracia por mes calendario**: no se cobra mora si el pago se registra en el **mismo mes y año** que la fecha de vencimiento de la cuota (entrega/refuerzo: misma regla respecto a su fecha de referencia).
- **Acumulativo**: a partir del primer mes posterior, el interés mensual se multiplica por la **cantidad de meses calendario de atraso**. Ej.: una cuota que venció en 12/2025 y se cobra en 10/2026 figura con el interés normal **× 10**; la cuota siguiente (venc. 01/2026) con **× 9**, y así sucesivamente, porque cada cuota se evalúa contra su propia `fecha_vencimiento`.
  - Fórmula: `interés = (capital + IVA de la línea) × porcentaje_interes / 100 × meses_atraso`.
  - `meses_atraso = (año_cobro − año_venc) × 12 + (mes_cobro − mes_venc)`, con mínimo 0.
- Si `iva_interes` está activo, se suma **10% adicional sobre el interés acumulado** (`interés / 10`). Ese IVA sobre interés es extra (no incluido en el interés base) y se refleja en el IVA mostrado en pantalla y factura.
- Helper único compartido: `backend/utils/mora.py → meses_atraso_calendario` (usado por `cobranzas.py` y `reportes.py`); en el frontend, `cobranzaFechaPago.ts → mesesAtrasoPorFechas`. El cálculo de pantalla (`montosLineaRespetandoFechaPago` / `montosLineaConMoraAcumulada`) recalcula el interés según la fecha de cobro seleccionada para que coincida con lo que persiste el backend.

## Factura preimpresa (configuración)

- Clave `factura_separacion_duplicado_cm` (0–20, número): espacio vertical en centímetros entre la primera copia y el duplicado al generar el HTML/PDF para impresión; se define en Pantalla configuración → pestaña Factura.
- Claves `factura_ancho_cm` (8–50, por defecto **21,2**) y `factura_alto_cm` (5–40, por defecto **15**): ancho y alto de **cada copia** de la factura preimpresa (original y duplicado), editables en la misma pestaña Factura.

### Geometría y unidades (mm/cm) — fidelidad al imprimir

- **Fuente única de verdad**: toda la conversión de coordenadas vive en `frontend/src/lib/facturaLayoutConstants.ts`. El diseñador de la pestaña Factura (`FacturaTab.tsx`) y el generador del PDF (`facturaGenerator.ts`) importan exactamente las mismas constantes y funciones, evitando que se desincronicen las escalas.
  - Lienzo del diseñador: `FACTURA_CANVAS_W = 800` px × `FACTURA_CANVAS_H = 600` px.
  - Tamaño por defecto de cada copia: **21,2 × 15 cm** (`FACTURA_ANCHO_MM_DEFAULT = 212`, `FACTURA_ALTO_COPIA_MM_DEFAULT = 150`), configurable con `factura_ancho_cm` / `factura_alto_cm`.
  - Alto de la hoja PDF: `facturaHojaAltoMm(altoCopia, gap) = altoCopia × 2 + gap`.
  - Conversión px↔mm: `facturaPxToMmX/Y`, `facturaMmToPxX/Y` (parametrizadas por ancho y alto de copia).
- **Selector de unidad** (cm/mm) en el diseñador: solo cambia cómo se muestran/editan los valores en pantalla; internamente todo se almacena en px y se convierte a mm para el PDF. Antes, mover un elemento 1 cm en la UI se traducía en 4–5 cm en la hoja por una escala inconsistente entre diseñador y PDF; ahora ambos comparten la misma geometría, por lo que 1 cm en pantalla = 1 cm impreso.
- Cobertura: `frontend/src/lib/facturaLayoutConstants.test.ts` valida ida/vuelta de conversiones y escalas.

### Datos en la factura desde cobranzas

Al registrar el cobro en Tesorería, el PDF preimpreso se arma con `generarFacturaPreimpresa` y el objeto `cliente` que viene del mismo **GET cuotas-vencidas** (u actualización posterior del cliente). El mapeo está centralizado en `frontend/src/lib/clienteFacturaDesdeApi.ts` (`clienteFacturaDesdeApi`): nombre/apellido, **cédula** (`cedula` o alias `ci`), **RUC**, dirección (`direccion_particular` → `direccion` → `direccion_laboral`), teléfono (`telefono_movil` → `telefono_particular` → `telefono_laboral` → `telefono`). En el casillero de documento del cliente se escribe **sólo el número** (prioridad RUC; si no existe, cédula); no se antepone texto `R.U.C.:` ni `C.I.:` porque el preimpreso ya lo trae impreso. Los campos de empresa (razón social, RUC empresa, timbrado) siguen siendo constantes en `facturaGenerator.ts`. Montos, concepto (texto del formulario al imprimir), número y fecha de factura salen del propio flujo de cobranza guardado.

## Comandos útiles

Desde `backend/`:

- `python run_all_schema_migrations.py`
- `python -m pytest` (API, modelos y smoke de endpoints)

Desde `frontend/`:

- `npm run dev`
- `npm run lint`
- `npm run test` (Vitest: utilidades, smoke de imports y pruebas de UI puntuales)

### Mensajes de error en el frontend

El servicio `apiService` lanza `Error` con el mensaje ya resuelto desde el JSON del backend y, cuando aplica, adjunta `error.body`. La función `getApiErrorMessage` en `frontend/src/lib/apiError.ts` unifica la lectura de mensajes (también compatible con `response.data` estilo axios) para mostrar alertas/notificaciones coherentes.

