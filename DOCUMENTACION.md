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
- **Precisión px↔cm/mm**: los campos numéricos de posición/tamaño y `buildFacturaLayoutPlantillaCompleta` guardan la posición en **píxeles con decimales** (sin `Math.round`). Con el lienzo de 800×600 px para una copia de 21,2×15 cm, 1 px representa ≈0,27 mm; redondear al cargar un valor en cm/mm introducía hasta medio milímetro de corrimiento respecto al valor tipeado. Al arrastrar con el mouse (Rnd) la posición sigue en píxeles enteros de pantalla, lo cual es aceptable porque el mouse ya está limitado a esa resolución.
- Cobertura: `frontend/src/lib/facturaLayoutConstants.test.ts` valida ida/vuelta de conversiones, escalas y que la plantilla completa reproduzca las posiciones en cm de forma exacta (antes se toleraba ~0,3 mm de error por el redondeo a px entero).
- **Ajustes de posición de la plantilla por defecto** (`FACTURA_PLANTILLA_COMPLETA_CM`): la sección superior (fecha, cliente, dirección, CI/RUC, teléfono, marcas de contado/crédito) se corrió primero 5 mm hacia arriba y luego 2 mm hacia abajo (neto: 3 mm más arriba que el original); la marca de crédito (X) además se corrió 2 mm hacia la derecha; la línea de liquidación de IVA (IVA 5%, IVA 10%, Total IVA) se corrió 4 mm hacia abajo; y la columna "10%" del ítem, su subtotal (`subtotal_gravada_10`) y el total numérico (`total`, no `total_letras`) se corrieron 2 mm hacia la derecha.
- **Bloque "Importe" (precio unitario/de línea)**: en `FACTURA_PLANTILLA_ESTILOS` tiene `imprimirEnPdf: false` por defecto (no se imprime en la factura, a pedido del cliente), aunque sigue disponible en el diseñador como bloque "solo guía" reposicionable; se reactiva marcando el checkbox "Imprimir en PDF" en la pestaña Factura. La tabla fija de respaldo (`generarFacturaPreimpresa`, rama sin `layout_factura` guardado) también deja de imprimir esa columna.

### Datos en la factura desde cobranzas

Al registrar el cobro en Tesorería, el PDF preimpreso se arma con `generarFacturaPreimpresa` y el objeto `cliente` que viene del mismo **GET cuotas-vencidas** (u actualización posterior del cliente). El mapeo está centralizado en `frontend/src/lib/clienteFacturaDesdeApi.ts` (`clienteFacturaDesdeApi`): nombre/apellido, **cédula** (`cedula` o alias `ci`), **RUC**, dirección (`direccion_particular` → `direccion` → `direccion_laboral`), teléfono (`telefono_movil` → `telefono_particular` → `telefono_laboral` → `telefono`). En el casillero de documento del cliente se escribe **sólo el número** (prioridad RUC; si no existe, cédula); no se antepone texto `R.U.C.:` ni `C.I.:` porque el preimpreso ya lo trae impreso. Los campos de empresa (razón social, RUC empresa, timbrado) siguen siendo constantes en `facturaGenerator.ts`. Montos, concepto (texto del formulario al imprimir), número y fecha de factura salen del propio flujo de cobranza guardado.

### Desglose Exenta / Gravada 5% / Gravada 10% / IVA del ítem de factura

`FormularioCobranza.tsx` arma un único ítem de factura por cobro (puede combinar contado, entrega, cuotas y refuerzos en el mismo recibo). El desglose de ese ítem lo calcula `desgloseFacturaDesdeCobranzas` (`frontend/src/lib/ivaCuotas.ts`) a partir de los montos **realmente persistidos** por cada respuesta del backend (`importe_cuota`, `iva_cobrado`, `interes_cobrado` de `Cobranza.to_dict()`), no de un recálculo del 70/30 sobre el total combinado:

- El **interés moratorio tributa siempre al 10% adicional** (`ivaDesdeInteresMoratorio = interés / 10`), sin importar si la venta factura al 5% o al 10%. Ese IVA y su base (`interés × 10`, ver `itemColumnasPreimpresa`) se ubican en las columnas **IVA 10%** y **Gravada 10%**.
- El IVA del capital (regla 70/30) se separa del IVA de interés restando: `ivaBaseCapital = iva_cobrado − ivaInteres`. Si la venta factura al 5%, va a **IVA 5% / Gravada 5%**; si factura al 10%, se suma al IVA de interés en **IVA 10% / Gravada 10%** (misma tasa).
- **Exenta** = 70% del capital con su IVA incluido (`importe_cuota + ivaBaseCapital`); el interés **nunca** es exenta.
- **Gravada 5% / Gravada 10%** (`gravada5`/`gravada10` en `desgloseFacturaDesdeCobranzas`, plasmados en `itemColumnasPreimpresa` de `facturaGenerator.ts`) son el **30% de la cuota CON el IVA incluido** (no la base neta sin IVA). El interés moratorio (IVA sumado aparte: `iva = interés/10`) aporta a Gravada 10% como `interés + IVA(interés)`. Así, `Exenta (70%) + Gravada (30%, con IVA embebido)` reconstruyen el 100% de la cuota **sin sumar el IVA aparte**.
  - `gravada5`/`gravada10` se calculan **directo desde `capitalConIva` (= capital + IVA persistidos) × 0.3**, NO multiplicando `iva5`/`iva10` ya redondeados por 21/11: como los montos persistidos vienen redondeados a guaraníes enteros, derivar la gravada desde el IVA ya redondeado amplifica ese redondeo ×21/×11 (bug detectado: una cuota de Gs. 541.667 mostraba Gs. 162.498 en la columna Gravada 5% en vez de Gs. 162.500, por una diferencia de apenas Gs. 0,1 en el IVA antes de redondearlo a entero).
  - `FormularioCobranza.tsx` pasa `baseGravada5`/`baseGravada10` explícitos (desde `desgloseFacturaDesdeCobranzas`) al ítem de factura; `itemColumnasPreimpresa` solo deriva `iva5 × 21` / `iva10 × 11` como *fallback* si el caller no los provee.
- **Descuentos** (`descuento_capital` / `descuento_interes` de cada cobranza, cargados desde la pestaña de cobro): cada uno reduce **únicamente su propia base** — `descuento_capital` resta de `importe_cuota` (Exenta/Gravada 5% o 10% del capital, según la venta) y `descuento_interes` resta de `interes_cobrado` (Gravada 10% del interés) — sin mezclarse entre sí.
  - `descuento_capital` **no reduce** el IVA del capital: `iva_cobrado` queda intacto en esa porción (igual que antes).
  - `descuento_interes` se ingresa como **interés puro, sin su IVA** (p. ej. condonar 1 de 2 meses de mora: solo el monto del interés de ese mes). El backend (`registrar_cobranzas_multiples`, `cobranzas.py`) descuenta **automáticamente** el 10% de IVA correspondiente a ese monto de `iva_cobrado` — así el usuario no tiene que sumar manualmente interés + su IVA al condonar mora. En el frontend, `desgloseFacturaDesdeCobranzas` reconstruye ese mismo IVA-sobre-interés-neto calculando `ivaDesdeInteresMoratorio(interés − descuento_interes)` en vez de sobre el interés bruto, y `FormularioCobranza.tsx` (`calcularTotales`) aplica la misma resta a la vista previa **antes** de guardar el cobro, para que lo que se ve en pantalla coincida con lo que queda persistido.
- Cualquier diferencia remanente entre el neto cobrado y `capitalNeto + interesNeto + IVA` (p. ej. `otros_cargos` o un adelanto incluido en el mismo recibo) se trata como monto adicional **no gravado** y se suma a `exentas`, en vez de escalarse proporcionalmente sobre todo el desglose.
- La **Liquidación del IVA** (bloques `iva_5`, `iva_10`, `total_iva`, parte inferior de la factura) es solo informativa/declarativa: no se suma a `exenta + gravada5 + gravada10` para llegar al total (el IVA ya está incluido dentro de la columna Gravada correspondiente).
- **Antes de este fix (v1)**, se recalculaba `ivaDesdeMontoLinea70_30` sobre el total combinado (capital + interés), lo que absorbía el interés dentro del split 70/30 y dejaba **Gravada 10%** en 0 cuando la venta facturaba al 5% (el IVA del interés se perdía). Corregido eso, `itemColumnasPreimpresa` todavía mostraba en "Gravada 5%/10%" la **base neta sin IVA** (`iva × 20` / `iva × 10`) en vez del 30% con IVA incluido; y al corregir a `× 21`/`× 11`, derivarlo desde el IVA ya redondeado a guaraníes enteros amplificaba ese redondeo (de ahí el paso final: calcular `gravada5`/`gravada10` directo desde `capitalConIva`, no desde `iva5`/`iva10`).
- **Antes de este fix (v2 — descuentos)**: cualquier diferencia entre el bruto (capital+interés+IVA persistidos) y el neto cobrado (con descuento ya aplicado) se corregía con un **único factor proporcional** aplicado por igual a Exenta, Gravada 5% y Gravada 10%. Eso hacía que, p. ej., condonar 1 de 2 meses de interés (descuento exclusivo de interés) también recortara el capital (Exenta/Gravada 5%) y, a la vez, no recortara lo suficiente el interés (Gravada 10%). Ahora `desgloseFacturaDesdeCobranzas` recibe `descuento_capital`/`descuento_interes` de cada fuente y los aplica cada uno a su propia base.
- **Antes de este fix (v3 — IVA del interés condonado)**: `descuento_interes` no reducía `iva_cobrado` en absoluto (el usuario debía sumar manualmente interés + su IVA para condonar un mes completo, o de lo contrario el cliente seguía pagando el IVA del mes "perdonado"). Ahora, tanto el backend (`iva_interes_moratorio(descuento_interes)` restado de `iva` antes de persistir) como el frontend (`ivaInteresTotal` calculado sobre `interesNeto` en vez de `interesTotal`) descuentan ese 10% automáticamente a partir del monto de interés puro ingresado.
- **"Nuevo saldo" y descuentos (`FormularioCobranza.tsx`)**: un descuento (`descuento_capital`/`descuento_interes`) **condona** deuda, no la posterga: la(s) cuota(s) del cobro quedan igual de "saldadas" con o sin descuento. Por eso el **"nuevo saldo"** (deuda pendiente del resto de la operación, `saldoTotalOperacion(ventaData) − X`) se calcula contra `totalBaseSinDescuentos` (`frontend/src/lib/ivaCuotas.ts`: capital + interés + otros_cargos + IVA, **sin** restar ningún descuento), y **no** contra `totalCobrar` (que sí refleja el descuento en el efectivo a cobrar). Antes de este fix, aplicar un descuento hacía que el saldo pendiente **subiera** de nuevo (como si la deuda condonada siguiera pendiente), en vez de mantenerse igual al del cobro sin descuento. Aplica a las 4 vistas que muestran/validan el saldo: el resumen en vivo, el snapshot congelado tras guardar, y los topes de "adelanto" (`validarAdelantoSiAplica`/`adelantoMeta`).
  - Cobertura: `frontend/src/lib/ivaCuotas.test.ts` (`describe("totalBaseSinDescuentos")`).
- **Bug relacionado: la factura imprimía el total de más al condonar interés**. Al registrar el cobro, `FormularioCobranza.tsx` envía `total_cobrar` al backend (`POST /api/cobranzas/registrar-multiple`) como un *hint* que el backend usa para validar/pisar el total calculado (`cobranzas.py`, `total_cobrado_final = tc` si `total_cobrar > 0`). Ese `total_cobrar` se armaba sumando `capital + interés + iva **crudo** + otros_cargos − descuentos` por cuota — sin la reducción automática del 10% de IVA que el backend sí aplica sobre `descuento_interes` (ver más arriba). El backend, al confiar en ese total inflado, terminaba persistiendo un `Cobranza.total_cobrado` mayor al que realmente correspondía (p. ej. condonar Gs. 1.800.000 de interés debía bajar el total en Gs. 1.980.000, pero el `total_cobrar` enviado solo lo bajaba en Gs. 1.800.000): la factura imprimía Gs. 21.830.000 en vez de Gs. 21.650.000, con la Exenta inflada en el remanente (Gs. 180.000) que `desgloseFacturaDesdeCobranzas` no podía explicar por descuentos y sumaba como `extraNoGravado`.
  - Corregido reemplazando ese cálculo por `totalCobrarLineasConDescuento` (`frontend/src/lib/ivaCuotas.ts`), que replica línea por línea EXACTAMENTE la fórmula del backend (incluida la reducción de IVA por `descuento_interes`), evitando que este hint quede desincronizado con lo que el backend realmente calcula.
  - Cobertura: `frontend/src/lib/ivaCuotas.test.ts` (`describe("totalCobrarLineasConDescuento")`, incluye el caso exacto reportado: 2 cuotas, Gs. 1.800.000 de interés condonado → total Gs. 21.650.000).
- Cobertura: `frontend/src/lib/ivaCuotas.test.ts` y `frontend/src/lib/facturaGenerator.test.ts` (incluye el caso de referencia cuota Gs. 1.000.000 / IVA 5% / 2 meses de atraso al 3% mensual → Exenta 700.000 + Gravada 5% 300.000 + Gravada 10% 66.000, IVA 5% Gs. 14.286 e IVA 10% Gs. 6.000; y los casos de descuento exclusivo de capital o de interés, este último con el 10% de IVA auto-descontado); en el backend, `backend/tests/test_ventas_cobranzas_endpoints.py::test_registrar_multiple_caso_exacto_cuota_1m_2_meses_atraso_iva5` y `::test_registrar_multiple_descuento_interes_no_afecta_capital_ni_iva_persistidos` fijan los montos persistidos (`importe_cuota`, `iva_cobrado`, `interes_cobrado`, `descuento_capital`, `descuento_interes`) que alimentan ese desglose.

## Backend: dependencias Python y arranque desde el instalador (Tauri)

El ejecutable de Tauri (`frontend/src-tauri/src/commands.rs::start_backend`) **no empaqueta un Python propio ni instala paquetes**: busca un intérprete `python`/`py` en el sistema (PATH, `C:\PythonXX`, `%LOCALAPPDATA%\Programs\Python`, etc.) y ejecuta `backend_dist/run_backend.py` con él. Por eso, la máquina donde se instala la app **debe tener Python 3.9+ con los paquetes de `backend/requirements.txt` ya instalados** (`pip install -r requirements.txt`) para ese mismo intérprete; si el `python` que resuelve el PATH no los tiene, el backend no llega a escuchar el puerto 5000 y el login falla con `Failed to fetch` (el frontend cargó pero no hay servidor que responda).

Versiones vigentes (compatibles con Python 3.9 a 3.13+; antes de Flask 3/Werkzeug 3 fallaban en Python 3.13+ con `AttributeError: module 'ast' has no attribute 'Str'`):

- Flask 3.x, Werkzeug 3.x, Flask-SQLAlchemy 3.x, SQLAlchemy 2.x, Flask-JWT-Extended 4.7+, PyJWT 2.13+, Flask-CORS 4.x, Flask-Bcrypt 1.0.1, python-dotenv 1.x.

La identidad del JWT (`create_access_token(identity=...)`) se guarda como **string** (`str(usuario.id)`), no como `int`: PyJWT 2.10+ exige que el claim `sub` sea string y rechaza el token con `422 Subject must be a string` si no lo es. Los decoradores de `backend/auth.py` y `backend/utils/permisos.py` convierten de vuelta con `int(get_jwt_identity())` antes de consultar `Usuario.query.get(...)`.

Ante un `Failed to fetch` en un build instalado, revisar en la carpeta de datos de la app (`%LOCALAPPDATA%\<Nombre de la app>\`) los logs `backend_startup.log`, `backend_stdout.log` y `backend_stderr.log`: ahí queda el traceback exacto de por qué el backend no arrancó (Python no encontrado, paquete faltante, o incompatibilidad de versión).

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

