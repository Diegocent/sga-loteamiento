# Estado de Tareas - Verificación Completa del Código

## ✅ COMPLETADAS

### 9. Reportes sin mocks
**Estado:** ✅ COMPLETO
- **Backend:** Los endpoints de reportes retornan datos reales en formato exacto de los mocks
- **Frontend:** Ya no usa mocks, consume datos del API
- **Archivos:** `backend/routes/reportes.py`, `frontend/src/pages/reportes/Reportes.tsx`
- **Nota:** El archivo `mockData.ts` aún existe pero no se usa en reportes

### 10. Filtros de reportes con estado separado
**Estado:** ✅ COMPLETO
- **Frontend:** Implementado `filtrosGenerales` y `filtrosEspecificos` separados
- **Archivo:** `frontend/src/pages/reportes/Reportes.tsx` líneas 42-58

### 11. Opciones de reportes (previsualización, imprimir, exportar)
**Estado:** ✅ COMPLETO
- **Generar Reporte:** Abre previsualización
- **Imprimir:** Envía directo a impresora
- **Exportar PDF:** Descarga directamente
- **Archivo:** `frontend/src/pages/reportes/Reportes.tsx` líneas 204-262

### 12. Quitar vista previa de acciones
**Estado:** ✅ COMPLETO
- **Frontend:** Removida opción separada, ahora es la acción por defecto de "Generar Reporte"
- **Archivo:** `frontend/src/pages/reportes/Reportes.tsx`

### 13. Imagen correcta de Serimsa en reportes
**Estado:** ✅ COMPLETO
- **Frontend:** Logo cargado desde `@/assets/logo.png` en `pdfGenerator.ts`
- **Archivo:** `frontend/src/lib/pdfGenerator.ts` líneas 26-46

### 14. Totales y detalles extra en reportes, utils separados
**Estado:** ✅ COMPLETO
- **Utils creados:** `estadoCuentaUtils.ts`, `clientesAtrasadosUtils.ts`, `comisionUtils.ts`
- **Totales agregados:** En `generarEstadoCuenta` se muestran totales al final
- **Archivos:** `frontend/src/lib/reportUtils/*.ts`, `frontend/src/lib/pdfGenerator.ts` líneas 443-490

### 22. Dashboard con datos reales
**Estado:** ✅ COMPLETO
- **Backend:** Endpoint `/api/dashboard/estadisticas` retorna datos reales
- **Frontend:** Consume datos del backend
- **Archivos:** `backend/routes/dashboard.py`, `frontend/src/pages/Dashboard.tsx`

### 6. Estado de lote afecta venta
**Estado:** ✅ COMPLETO
- **Backend:** Cuando se modifica estado de lote a algo diferente de "Vendido", marca ventas como "Inactiva"
- **Archivo:** `backend/routes/catalogos.py` líneas 279-289

### 7. Mostrar solo ventas activas en cobranzas
**Estado:** ✅ COMPLETO
- **Backend:** Filtra por `Venta.estado.in_(['Vendido', 'Activo'])`
- **Archivo:** `backend/routes/cobranzas.py` líneas 112, 125

### 8. Editar venta y guardar en historial
**Estado:** ✅ COMPLETO
- **Backend:** Endpoint PUT `/api/ventas/<id>` guarda cambios de cliente en `HistorialVenta`
- **Frontend:** Permite editar venta y muestra historial
- **Archivos:** `backend/routes/ventas.py` líneas 430-474, `frontend/src/pages/ventas/VentaForm.tsx`

### 5. Cierre de caja relaciona cobranzas
**Estado:** ✅ COMPLETO
- **Backend:** Al crear cierre, asigna `cierre_caja_id` a cobranzas del día
- **Archivo:** `backend/routes/cierre_caja.py` líneas 14-42

---

## ⚠️ PARCIALMENTE COMPLETAS / REQUIEREN VERIFICACIÓN

### 1. Intereses en venta se guardan correctamente
**Estado:** ⚠️ VERIFICAR - Posible problema
- **Backend:** Los intereses se calculan y guardan en cuotas (líneas 350-370 de `ventas.py`)
- **Problema identificado:** 
  - Si el frontend envía `cuotas_desde_front`, los intereses vienen desde ahí (línea 208)
  - Si no envía cuotas, se calculan dividiendo `total_interes` entre cantidad de cuotas (línea 351)
  - **PROBLEMA:** Cuando se consulta la venta con GET, las cuotas deberían tener el campo `interes` pero hay que verificar que no esté en 0
- **Verificar:** 
  1. Que cuando se crea una venta con intereses, estos se guarden en cada cuota
  2. Que al consultar la venta, los intereses aparezcan en `venta.cuotas[].interes`
- **Archivo:** `backend/routes/ventas.py` líneas 207-225, 350-370, 414

### 2. Suma de valores en cobranzas coincide con tabla
**Estado:** ⚠️ VERIFICAR
- **Frontend cálculo:** 
  - `subtotal = capital + interes + otros_cargos - descuento_capital - descuento_interes` (línea 97-102)
  - `totalCobrar = subtotal + iva` (línea 103)
- **Backend cálculo:**
  - `subtotal = capital + interes + otros_cargos - descuento_capital - descuento_interes` (línea 162)
  - `total_linea = subtotal + iva` (línea 165)
- **Tabla muestra:** `total_cobrado` del backend (línea 24 de `ListaCobranzas.tsx`)
- **Verificar:** Que el cálculo del frontend coincida exactamente con el del backend
- **Archivos:** 
  - `frontend/src/pages/cobranzas/components/FormularioCobranza.tsx` líneas 97-103
  - `backend/routes/cobranzas.py` líneas 162-165
  - `frontend/src/pages/cobranzas/components/ListaCobranzas.tsx` línea 24

### 3. Descuento resta al total a pagar
**Estado:** ⚠️ PARCIAL - Requiere ajuste
- **Backend:** 
  - Descuento se resta del subtotal (línea 162)
  - Se suma al `aplicado_al_saldo` (línea 170) lo cual está CORRECTO
  - El nuevo saldo se calcula: `saldo_anterior - aplicado_al_saldo` (línea 171)
- **Problema identificado:** 
  - El descuento se aplica correctamente al saldo, PERO hay que verificar que el `total_cobrado` refleje el descuento
  - Actualmente: `total_linea = subtotal + iva` donde subtotal ya tiene el descuento restado
  - **ESTO ESTÁ CORRECTO** - el descuento ya resta del total
- **Verificar:** Que cuando se aplica descuento, el total a pagar sea menor
- **Archivo:** `backend/routes/cobranzas.py` líneas 162-171

### 4. Monto de adelanto descuenta del saldo
**Estado:** ✅ COMPLETO
- **Backend:** 
  - Endpoint `/pago-adelantado` existe (líneas 260-352)
  - Descuenta del saldo: `nuevo_saldo = max(0, proxima_cuota.total - monto_adelantado)` (línea 306)
  - Se guarda como `descuento_capital` en la cobranza (línea 302)
  - Se actualiza el saldo de la cuota (línea 309)
- **Frontend:** 
  - Usa el endpoint cuando `tipo_pago === "adelantado"` (línea 164 de `FormularioCobranza.tsx`)
- **Archivos:** 
  - `backend/routes/cobranzas.py` líneas 260-352
  - `frontend/src/pages/cobranzas/components/FormularioCobranza.tsx` líneas 160-164

### 15. Factura con medidas correctas e impresión al cobro
**Estado:** ⚠️ PARCIAL
- **Generador creado:** `facturaGenerator.ts` con medidas estándar (80mm x 297mm)
- **Falta:** Integrar en el componente de cobranzas para que se genere al hacer cobro
- **Archivos:** `frontend/src/lib/facturaGenerator.ts`, falta integrar en `FormularioCobranza.tsx`

---

## ❌ PENDIENTES

### 16. Deducciones - investigar e implementar
**Estado:** ❌ PENDIENTE
- **Nota:** No está claro qué son las deducciones ni dónde aplicarlas
- **Acción requerida:** Investigar con el usuario qué son y dónde aplicarlas

### 17. Configuración IVA e Intereses
**Estado:** ❌ PENDIENTE
- **Frontend:** UI existe pero no está conectada al backend
- **Backend:** Falta crear endpoints y modelo de configuración
- **Archivos:** `frontend/src/pages/configuracion/Configuracion.tsx` líneas 130-175

### 18. Numerador de factura con secuencia
**Estado:** ❌ PENDIENTE
- **Modelo:** Campo `numero_factura` existe en `Venta` pero no hay lógica de secuencia
- **Falta:** Endpoint de configuración y lógica para generar siguiente número
- **Archivo:** `backend/models.py` línea 311, falta implementar en `backend/routes/ventas.py`

### 19. Configuración y ejecución de backup
**Estado:** ❌ PENDIENTE
- **Frontend:** UI existe pero no funcional
- **Backend:** No hay endpoints ni lógica de backup
- **Archivo:** `frontend/src/pages/configuracion/Configuracion.tsx` líneas 212-263

### 20. Permisos por pantalla
**Estado:** ❌ PENDIENTE
- **Falta:** Modelo de permisos, endpoints y UI para asignar permisos
- **Falta:** Lógica en frontend para ocultar/mostrar opciones según permisos

### 21. Personalización de contratos
**Estado:** ❌ PENDIENTE
- **Falta:** Pestaña en configuración, lógica de personalización con valores dinámicos
- **Falta:** Inferir El/La según sexo, usar imágenes oficiales

### 23. Probar login con diferentes usuarios y roles
**Estado:** ❌ PENDIENTE
- **Nota:** Requiere pruebas manuales con diferentes usuarios

### 24. Eliminar mocks y console.log
**Estado:** ⚠️ PARCIAL
- **Mocks:** `mockData.ts` existe pero no se usa en reportes (solo queda como referencia)
- **Console.log:** Hay 31 instancias de console.log/error/warn en el código
- **Archivos:** Ver grep results arriba

### 25. Búsqueda de funciones desde layout
**Estado:** ❌ PENDIENTE
- **Falta:** Implementar búsqueda global en `MainLayout.tsx`

### 26. Comprimir con Tauri
**Estado:** ❌ PENDIENTE
- **Falta:** Configurar Tauri y crear ejecutable

### 27. Documentación técnica
**Estado:** ❌ PENDIENTE

### 28. Documentación funcional
**Estado:** ❌ PENDIENTE

---

## RESUMEN

- **Completadas:** 11 puntos (4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 22)
- **Parciales/Verificar:** 4 puntos (1, 2, 3, 15, 24)
- **Pendientes:** 13 puntos (16, 17, 18, 19, 20, 21, 23, 25, 26, 27, 28)

**Total:** 28 puntos
**Completados:** ~39% (11/28)
**Parciales/Verificar:** ~14% (4/28)
**Pendientes:** ~46% (13/28)

## NOTAS IMPORTANTES

### Puntos que requieren pruebas manuales:
- **Punto 1:** Verificar que los intereses se muestren correctamente en la grilla de ventas
- **Punto 2:** Verificar que el total mostrado en el formulario coincida con el de la tabla
- **Punto 3:** Verificar que el descuento reduzca correctamente el total a pagar

### Puntos que requieren información del usuario:
- **Punto 16:** ¿Qué son las deducciones y dónde se aplican?

