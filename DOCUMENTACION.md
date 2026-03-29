# DOCUMENTACION

## Estructura del Proyecto

- `frontend/`: app React (Vite + Tauri), pantallas de ventas, cobranzas, reportes y catálogos.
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

### Tabla `cobranzas`

Cambios relevantes:

- `cuota_id` permitido en `NULL` para cobranzas de tipo `entrega` y `refuerzo`.
- Campos de soporte ya contemplados en el esquema:
  - `venta_id`, `tipo_cobranza`, `comision_administrativa`, `numero_factura`,
  - `descuento_capital`, `descuento_interes`, `subtotal`,
  - `iva_cobrado`, `interes_cobrado`, `otros_cargos`,
  - `anulado`, `fecha_anulacion`, `usuario_anula_id`,
  - `desglose_cuotas_json` (detalle por cuota para anulación consistente en cobranzas múltiples).

### Cobranzas: saldo histórico vs saldo actual

- `nuevo_saldo` se conserva como histórico de la operación (snapshot del recibo).
- `GET /api/cobranzas` expone además `saldo_operacion_actual` como saldo pendiente vigente de la venta.
- `GET /api/cierre-caja/pendientes` y `POST /api/cierre-caja` consideran pendientes solo cobranzas sin planilla y no anuladas.

## Fórmula de Cálculo

### Venta

- Capital para cuotas = `precio - descuento - monto_entrega - (refuerzo * cantidad_refuerzos)`.
- IVA en cuotas bajo regla 70/30:
  - Base gravada = 30% del monto.
  - IVA = base gravada * porcentaje IVA de la venta (5% o 10%).
- Entrega y refuerzo consideran IVA con la misma lógica 70/30.

### Intereses moratorios

- Todas las ventas operan con interés moratorio por porcentaje seleccionado.
- Si `iva_interes` está activo, se suma **10% adicional sobre el interés**.
- Ese IVA sobre interés es extra (no incluido en el interés base).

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

