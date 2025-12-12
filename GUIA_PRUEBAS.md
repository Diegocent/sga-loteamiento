# 📋 GUÍA DE PRUEBAS - SGA Loteamiento

> **Sistema:** SGA Loteamiento (SERINMSA)  
> **Versión:** 1.1.0  
> **Fecha:** Diciembre 2025

---

## 🗂️ ESTRUCTURA DEL SISTEMA

| Módulo | Ruta | Descripción |
|--------|------|-------------|
| **Dashboard** | `/` | Panel principal con estadísticas |
| **Gestión Comercial** | `/ventas` | Registro y gestión de ventas |
| **Tesorería** | `/cobranzas` | Registro de cobros y pagos |
| **Cierre de Caja** | `/cierre-caja` | Planillas diarias de caja |
| **Base de Datos** | `/catalogos` | Catálogos maestros (Fracciones, Lotes, Clientes, etc.) |
| **Reportes** | `/reportes` | Generación de informes PDF |
| **Configuración** | `/configuracion` | Parámetros del sistema |

---

## ✅ LISTA DE PRUEBAS

---

### **PRUEBA 1: Campos obligatorios – Validación**

**Objetivo:** Verificar que no se pueda guardar sin completar campos requeridos.

| Pantalla | Ubicación | Campos Obligatorios |
|----------|-----------|---------------------|
| Fracciones | Base de Datos → Pestaña "Fracciones" → Agregar | Nombre |
| Lotes | Base de Datos → Pestaña "Lotes" → Agregar | Fracción, Manzana, Número, Superficie |
| Clientes | Base de Datos → Pestaña "Clientes" → Agregar | Nombre, Apellido, Documento |
| Vendedores | Base de Datos → Pestaña "Vendedores" → Agregar | Nombre, Comisión % |
| Comisiones | Base de Datos → Pestaña "Comisiones" → Agregar Plan | Descripción, Porcentaje |
| Usuarios | Base de Datos → Pestaña "Usuarios" → Agregar | Usuario, Contraseña, Nivel |
| Nueva Venta | Gestión Comercial → Nueva Venta | Lote, Cliente, Vendedor, Precio |
| Nuevo Cobro | Tesorería → Seleccionar cuota → Registrar | Monto, Forma de Pago |

**Pasos:**
1. Ir a la pantalla indicada
2. Hacer clic en "Agregar" o "Nueva Venta"
3. Dejar TODOS los campos vacíos
4. Hacer clic en "Guardar"

**✅ Resultado esperado:**
- [ ] Aparece mensaje de error indicando los campos faltantes
- [ ] El formulario NO se cierra ni se borra
- [ ] No se envía petición al backend (verificar en consola F12)

---

### **PRUEBA 2: Nombres de opciones correctos**

**Objetivo:** Verificar que los textos en menús y pestañas sean correctos.

| Elemento | Ubicación | Texto Esperado |
|----------|-----------|----------------|
| Menú lateral | Sidebar izquierdo | "Base de Datos" (no "Catálogos") |
| Título página | Base de Datos | "Administración de Base de Datos" |
| Pestañas | Base de Datos | Fracciones, Lotes, Clientes, Vendedores, Cobradores, Comisiones, Usuarios |

**Pasos:**
1. Hacer clic en cada opción del menú lateral
2. Verificar el título de la página
3. En Base de Datos, revisar los nombres de las pestañas

**✅ Resultado esperado:**
- [ ] Menú muestra "Base de Datos" (no "Catálogos")
- [ ] Título dice "Administración de Base de Datos"
- [ ] No hay títulos antiguos

---

### **PRUEBA 3: Campos autocomplete auxiliares**

**Objetivo:** Verificar que los selectores muestren las opciones correctas.

| Campo | Ubicación | Debe Mostrar |
|-------|-----------|--------------|
| Fracción | Base de Datos → Lotes → Agregar | Lista de fracciones creadas |
| Manzana | Base de Datos → Lotes → Agregar | Manzanas de la fracción seleccionada |
| Lote | Gestión Comercial → Nueva Venta | Lotes disponibles (no vendidos) |
| Cliente | Gestión Comercial → Nueva Venta | Lista de clientes registrados |
| Vendedor | Gestión Comercial → Nueva Venta | Lista de vendedores activos |
| Plan Comisión | Gestión Comercial → Nueva Venta | Planes de comisión vigentes |

**Pasos:**
1. Ir a la pantalla indicada
2. Hacer clic en el selector/dropdown
3. Observar las opciones disponibles

**✅ Resultado esperado:**
- [ ] Solo aparecen opciones válidas y actuales
- [ ] No se muestran items vacíos o con ID
- [ ] Los nombres se muestran correctamente

---

### **PRUEBA 4: Botón "Cancelar/Atrás" y limpieza de campos**

**Objetivo:** Verificar que los campos se limpien al cancelar.

**Pasos:**
1. Ir a **Base de Datos → Fracciones → Agregar**
2. Completar: Nombre = "Test Fracción", Descripción = "Prueba"
3. Hacer clic en "Cancelar"
4. Hacer clic en "Agregar" nuevamente

**✅ Resultado esperado:**
- [ ] Los campos aparecen vacíos al reingresar
- [ ] No quedan datos de la sesión anterior
- [ ] No afecta otros formularios

**Repetir en:**
- [ ] Base de Datos → Lotes
- [ ] Base de Datos → Clientes
- [ ] Base de Datos → Vendedores
- [ ] Gestión Comercial → Nueva Venta

---

### **PRUEBA 5: Consolas fantasma en Tauri**

**Objetivo:** Verificar que no aparezcan ventanas de consola al usar la app.

**Pre-requisito:** Ejecutar build de producción:
```powershell
cd frontend
npm run tauri:build
```

**Pasos:**
1. Instalar la aplicación desde el instalador generado
2. Abrir la aplicación
3. Navegar por todas las pantallas:
   - Dashboard
   - Gestión Comercial
   - Tesorería
   - Cierre de Caja
   - Base de Datos (todas las pestañas)
   - Reportes
   - Configuración
4. Generar un reporte PDF
5. Cerrar y volver a abrir la aplicación

**✅ Resultado esperado:**
- [ ] NO se abre ninguna ventana de consola negra
- [ ] No parpadea ninguna ventana secundaria
- [ ] La aplicación carga normalmente

---

### **PRUEBA 6: Nombres de elementos UI renombrados**

**Objetivo:** Verificar que los elementos renombrados se muestren correctamente.

| Antes | Ahora | Ubicación |
|-------|-------|-----------|
| Catálogos | Base de Datos | Menú lateral y títulos |

**Pasos:**
1. Verificar el menú lateral izquierdo
2. Hacer clic en "Base de Datos"
3. Verificar el título de la página

**✅ Resultado esperado:**
- [ ] El menú muestra "Base de Datos" con icono de base de datos
- [ ] El título de la página es "Administración de Base de Datos"

---

### **PRUEBA 7: Placeholder correctamente asignado**

**Objetivo:** Verificar que los placeholders guíen al usuario.

| Campo | Ubicación | Placeholder Esperado |
|-------|-----------|---------------------|
| Cuotas Comisión | Base de Datos → Comisiones → Agregar | "1-2-3 (cuotas individuales)" |
| Cuotas Comisión | Base de Datos → Fracciones → Agregar | "1-2-3 (cuotas individuales)" |
| Ubicación Backup | Configuración → Backup | "Dejar vacío para usar carpeta de instalación" |

**Pasos:**
1. Ir a la pantalla indicada
2. Hacer clic en el input sin escribir nada
3. Observar el texto gris (placeholder)

**✅ Resultado esperado:**
- [ ] El placeholder muestra el texto indicado
- [ ] Es claro y orientativo

---

### **PRUEBA 8: Formulario no se borra al fallar**

**Objetivo:** Verificar que los datos no se pierdan tras un error.

**Pasos:**
1. Ir a **Base de Datos → Clientes → Agregar**
2. Completar:
   - Nombre: "Juan"
   - Apellido: "Pérez"
   - Documento: (DEJAR VACÍO - campo obligatorio)
   - Teléfono: "0981123456"
3. Hacer clic en "Guardar"

**✅ Resultado esperado:**
- [ ] Aparece error indicando "Documento es requerido"
- [ ] Los campos Nombre, Apellido y Teléfono MANTIENEN sus valores
- [ ] Solo se marca el campo Documento con error
- [ ] El formulario NO se cierra

---

### **PRUEBA 9: Linderos de lotes se guardan**

**Objetivo:** Verificar que los linderos persistan correctamente.

**Pasos:**
1. Ir a **Base de Datos → Lotes**
2. Seleccionar un lote existente → Ver/Editar
3. Modificar los linderos:
   - Norte: "Calle Principal"
   - Sur: "Lote 5"
   - Este: "Lote 3"
   - Oeste: "Área verde"
4. Guardar
5. Cerrar el formulario
6. Volver a abrir el mismo lote

**✅ Resultado esperado:**
- [ ] Los cuatro linderos aparecen con los valores editados
- [ ] No se pierden datos al reabrir

---

### **PRUEBA 10: Input de observaciones (textarea)**

**Objetivo:** Verificar que las observaciones se guarden correctamente.

**Pasos:**
1. Ir a **Base de Datos → Clientes → Agregar**
2. Completar datos obligatorios
3. En "Observaciones", escribir un texto largo (más de 100 caracteres)
4. Guardar
5. Buscar el cliente creado → Ver/Editar

**✅ Resultado esperado:**
- [ ] El texto completo aparece guardado
- [ ] No se corta el texto
- [ ] El textarea permite scroll si es necesario

**Repetir en:**
- [ ] Base de Datos → Lotes (observaciones)
- [ ] Base de Datos → Fracciones (descripción)

---

### **PRUEBA 11: Formularios antiguos sin desapariciones**

**Objetivo:** Verificar que no desaparezcan campos al editar.

**Pasos:**
1. Ir a **Base de Datos → Lotes**
2. Seleccionar un lote existente → Editar
3. Verificar que TODOS los campos estén visibles:
   - Fracción, Manzana, Número
   - Superficie terreno, construida, total
   - Linderos (4 campos)
   - Estado, Precio
4. Modificar algún valor
5. Guardar

**✅ Resultado esperado:**
- [ ] Todos los campos son visibles
- [ ] No hay colapsos de divs
- [ ] No desaparecen inputs al hacer scroll

---

### **PRUEBA 12: Comisión individual por vendedor**

**Objetivo:** Verificar que cada vendedor tenga su porcentaje de comisión.

**Pre-requisito:** Crear dos vendedores con diferentes comisiones:
- Vendedor A: 5%
- Vendedor B: 8%

**Pasos:**
1. Ir a **Gestión Comercial → Nueva Venta**
2. Seleccionar un lote con precio $10.000.000
3. Asignar Vendedor A (5%)
4. Guardar la venta
5. Crear otra venta con Vendedor B (8%)
6. Ir a **Reportes → Comisión Vendedores**

**✅ Resultado esperado:**
- [ ] Venta con Vendedor A muestra comisión de $500.000 (5% de 10M)
- [ ] Venta con Vendedor B muestra comisión de $800.000 (8% de 10M)
- [ ] Las comisiones se calculan correctamente según el vendedor

---

### **PRUEBA 13: IVA cuota → 70% exenta / 30% IVA 5%**

**Objetivo:** Verificar la distribución correcta del IVA en cuotas.

**Pasos:**
1. Ir a **Gestión Comercial → Nueva Venta**
2. Crear una venta a crédito con:
   - Precio total: $10.000.000
   - Cantidad de cuotas: 10
   - (Cuota = $1.000.000 cada una)
3. Revisar el desglose en la pestaña "Plan de Pagos"

**✅ Resultado esperado (por cuota de $1.000.000):**
- [ ] Exenta (70%): $700.000
- [ ] Gravada 5% (30%): $300.000
- [ ] IVA 5%: $14.286 (300.000 / 1.05 * 0.05)
- [ ] Total cuota: $1.000.000 (IVA incluido, no se suma)

---

### **PRUEBA 14: Comisión asignada y calculada**

**Objetivo:** Verificar el cálculo correcto de comisiones.

**Pasos:**
1. Ir a **Base de Datos → Comisiones**
2. Crear plan: "Plan Test" con 10%
3. Ir a **Gestión Comercial → Nueva Venta**
4. Crear venta de $5.000.000 con el plan creado
5. Revisar el campo "Importe Comisión"

**✅ Resultado esperado:**
- [ ] Comisión = $500.000 (10% de 5M)
- [ ] Se muestra en el formulario de venta
- [ ] Se asigna al vendedor correcto

---

### **PRUEBA 15: IVA incluido en el capital**

**Objetivo:** Verificar que el IVA no se sume dos veces.

**Pasos:**
1. Crear una venta con capital de $1.000.000
2. Generar las cuotas
3. Revisar que la suma de cuotas = capital original

**✅ Resultado esperado:**
- [ ] Capital no aumenta
- [ ] Suma de cuotas = precio de venta
- [ ] IVA se muestra pero no se suma al total

---

### **PRUEBA 16: Autorrelleno de cuenta corriente**

**Objetivo:** Verificar el formato automático de cuenta bancaria.

**Pasos:**
1. Ir a **Base de Datos → Clientes → Agregar**
2. En el campo "Cuenta Corriente", escribir: `0012345678`
3. Salir del campo (Tab o clic afuera)

**✅ Resultado esperado:**
- [ ] Se formatea automáticamente a: `00-123456-78`
- [ ] O el formato definido por el sistema

---

### **PRUEBA 17: Comisiones al propietario por cuotas específicas**

**Objetivo:** Verificar que solo las cuotas configuradas generen comisión.

**Pasos:**
1. Ir a **Base de Datos → Comisiones**
2. Crear plan con cuotas: `1-2` (formato con guión)
3. Asignar a una venta de 10 cuotas
4. Pagar cuota 1 → Verificar que genera comisión
5. Pagar cuota 2 → Verificar que genera comisión
6. Pagar cuota 3 → Verificar que NO genera comisión

**✅ Resultado esperado:**
- [ ] Cuota 1: SÍ genera comisión
- [ ] Cuota 2: SÍ genera comisión
- [ ] Cuota 3 en adelante: NO genera comisión

---

### **PRUEBA 18: Intereses con IVA 10%**

**Objetivo:** Verificar que los intereses generen IVA al 10%.

**Pasos:**
1. Crear una venta con cuotas
2. Dejar pasar la fecha de vencimiento (o simular mora)
3. Ir a **Tesorería** → Seleccionar la cuota vencida
4. Revisar el cálculo de interés

**✅ Resultado esperado:**
- [ ] Interés calculado según días de mora
- [ ] IVA del interés = Interés × 10%
- [ ] El IVA se muestra pero es informativo

---

### **PRUEBA 19: IVA de intereses NO se suma al total**

**Objetivo:** Verificar que el total a pagar no incluya el IVA de intereses.

**Pasos:**
1. Pagar una cuota con mora
2. Revisar el desglose:
   - Capital
   - Interés
   - IVA Interés (informativo)
   - Total a pagar

**✅ Resultado esperado:**
- [ ] Total = Capital + Interés (sin IVA de interés)
- [ ] IVA se muestra aparte solo para información

---

### **PRUEBA 20: Superficie total correcta**

**Objetivo:** Verificar la suma automática de superficies.

**Pasos:**
1. Ir a **Base de Datos → Lotes → Agregar**
2. Completar:
   - Superficie terreno: 100 m²
   - Superficie construida: 50 m²
3. Verificar el campo "Superficie total"

**✅ Resultado esperado:**
- [ ] Superficie total = 150 m² (calculado automáticamente)
- [ ] Persiste al guardar y reabrir

---

### **PRUEBA 21: Reportes funcionan en Tauri**

**Objetivo:** Verificar que los reportes PDF se generen correctamente.

**Pasos:**
1. Ir a **Reportes**
2. Seleccionar "Estado de Cuenta"
3. Elegir un cliente con ventas
4. Generar el reporte

**✅ Resultado esperado:**
- [ ] El PDF se genera sin errores
- [ ] Se abre en el visor del sistema
- [ ] Las imágenes y fuentes se muestran correctamente

**Repetir con:**
- [ ] Clientes Atrasados
- [ ] Comisión Vendedores
- [ ] Planilla Propietario

---

### **PRUEBA 22: Anticipo y refuerzo afectan cuotas**

**Objetivo:** Verificar que anticipos y refuerzos reduzcan el capital.

**Pasos:**
1. Ir a **Gestión Comercial → Nueva Venta**
2. Configurar:
   - Capital: $10.000.000
   - Anticipo: $2.000.000
   - Refuerzo: $1.000.000
3. Generar plan de pagos

**✅ Resultado esperado:**
- [ ] Capital a financiar = $7.000.000 (10M - 2M - 1M)
- [ ] Las cuotas se calculan sobre $7.000.000
- [ ] Anticipo y refuerzo aparecen como pagos separados

---

### **PRUEBA 23: Manzana con letras (no NaN)**

**Objetivo:** Verificar que las manzanas acepten caracteres alfanuméricos.

**Pasos:**
1. Ir a **Base de Datos → Lotes → Agregar**
2. En el campo Manzana, escribir:
   - Prueba 1: "A"
   - Prueba 2: "Z2"
   - Prueba 3: "15B"
3. Guardar

**✅ Resultado esperado:**
- [ ] No muestra "NaN" ni errores
- [ ] Se guarda como string
- [ ] Se muestra correctamente en la tabla

---

### **PRUEBA 24: Año en conceptos de recibo**

**Objetivo:** Verificar que el año aparezca en los conceptos.

**Pasos:**
1. Ir a **Tesorería**
2. Seleccionar una cuota y registrar el pago
3. Generar el recibo/factura PDF
4. Revisar el concepto

**✅ Resultado esperado:**
- [ ] Concepto muestra: "Cuota Enero 2025" (o el mes correspondiente)
- [ ] El año NO se omite

---

### **PRUEBA 25: Interés en columna IVA 10%**

**Objetivo:** Verificar que el interés se clasifique correctamente.

**Pasos:**
1. Generar un pago con interés por mora
2. Revisar el reporte de cierre de caja

**✅ Resultado esperado:**
- [ ] El interés aparece en la columna de IVA 10%
- [ ] No aparece en la columna de IVA 5%
- [ ] El cálculo es: Interés × 10%

---

### **PRUEBA 26: Fondo de texto automático en PDF**

**Objetivo:** Verificar que los fondos/membretes aparezcan en los PDF.

**Pasos:**
1. Configurar una imagen de fondo en **Configuración → Contratos**
2. Generar un contrato de venta
3. Revisar el PDF

**✅ Resultado esperado:**
- [ ] El fondo/membrete aparece
- [ ] No está pixelado
- [ ] No da error de ruta de imagen

---

### **PRUEBA 27: No seleccionar cuotas no rompe la app**

**Objetivo:** Verificar que la app maneje correctamente la ausencia de cuotas.

**Pasos:**
1. Ir a **Gestión Comercial → Nueva Venta**
2. Configurar una venta al contado (sin cuotas)
3. Guardar

**✅ Resultado esperado:**
- [ ] La venta se guarda correctamente
- [ ] No hay errores de JavaScript (F12 → Console)
- [ ] No crashea la aplicación

---

### **PRUEBA 28: Firma según sexo**

**Objetivo:** Verificar que el contrato cambie el texto según el sexo del cliente.

**Pasos:**
1. Crear cliente masculino (Sexo: M)
2. Crear venta → Generar contrato
3. Crear cliente femenino (Sexo: F)
4. Crear venta → Generar contrato
5. Comparar el pie de firma

**✅ Resultado esperado:**
- [ ] Cliente masculino: "EL COMPRADOR" o similar
- [ ] Cliente femenino: "LA COMPRADORA" o similar

---

### **PRUEBA 29: Creación de usuarios – contraseña requerida**

**Objetivo:** Verificar que no se pueda crear usuario sin contraseña.

**Pasos:**
1. Ir a **Base de Datos → Usuarios → Agregar**
2. Completar:
   - Usuario: "test_user"
   - Contraseña: (DEJAR VACÍO)
   - Nivel: Operador
3. Guardar

**✅ Resultado esperado:**
- [ ] Mensaje de error: "Contraseña requerida"
- [ ] No se crea el usuario
- [ ] No hay error 500 del servidor

---

### **PRUEBA 30: Cambio de estado de cuotas**

**Objetivo:** Verificar que el estado de las cuotas se actualice correctamente.

**Pasos:**
1. Ir a **Tesorería**
2. Buscar un cliente con cuotas pendientes
3. Seleccionar una cuota → Registrar pago
4. Completar el pago
5. Verificar el estado de la cuota

**✅ Resultado esperado:**
- [ ] Estado cambia a "PAGADO" o "PAGADA"
- [ ] Fecha de pago registrada
- [ ] Intereses e IVA calculados correctamente
- [ ] La cuota ya no aparece como pendiente

---

### **PRUEBA 31: Planilla del propietario**

**Objetivo:** Verificar los cálculos de la planilla del propietario.

**Pasos:**
1. Ir a **Reportes → Planilla del Propietario**
2. Seleccionar período con ventas y cobranzas
3. Generar reporte

**Verificar:**
| Concepto | Cálculo Esperado |
|----------|------------------|
| Comisión vendedor | Según % configurado |
| IVA 10% sobre comisión | Comisión × 10% |
| Deducciones | Según configuración |
| Neto a transferir | Total - IVA - Comisiones - Deducciones |

**✅ Resultado esperado:**
- [ ] Comisiones correctamente sumadas
- [ ] IVA 10% aplicado sobre comisiones
- [ ] Neto calculado correctamente
- [ ] Cuotas detalladas en el reporte

---

### **PRUEBA 32: Error "Select Item sin valor"**

**Objetivo:** Verificar que no existan opciones vacías en los selectores.

**Pasos:**
1. Abrir cada selector de la aplicación:
   - Fracción (en Lotes)
   - Manzana (en Lotes)
   - Cliente (en Ventas)
   - Vendedor (en Ventas)
   - Plan Comisión (en Ventas)
   - Nivel de Acceso (en Usuarios)
2. Inspeccionar con F12 → Elements
3. Buscar `<option value="">`

**✅ Resultado esperado:**
- [ ] No hay opciones con value="" excepto placeholders intencionales
- [ ] Al seleccionar una opción, no genera error
- [ ] Al guardar, los valores se envían correctamente

---

## 📊 RESUMEN DE RESULTADOS

| # | Prueba | Estado | Observaciones |
|---|--------|--------|---------------|
| 1 | Campos obligatorios | ⬜ | |
| 2 | Nombres opciones | ⬜ | |
| 3 | Autocomplete | ⬜ | |
| 4 | Botón Atrás | ⬜ | |
| 5 | Consolas fantasma | ⬜ | |
| 6 | Nombres UI | ⬜ | |
| 7 | Placeholders | ⬜ | |
| 8 | Formulario no se borra | ⬜ | |
| 9 | Linderos | ⬜ | |
| 10 | Observaciones | ⬜ | |
| 11 | Formularios antiguos | ⬜ | |
| 12 | Comisión vendedor | ⬜ | |
| 13 | IVA 70/30 | ⬜ | |
| 14 | Comisión calculada | ⬜ | |
| 15 | IVA incluido | ⬜ | |
| 16 | Cuenta corriente | ⬜ | |
| 17 | Comisión por cuotas | ⬜ | |
| 18 | Interés IVA 10% | ⬜ | |
| 19 | IVA interés no suma | ⬜ | |
| 20 | Superficie total | ⬜ | |
| 21 | Reportes Tauri | ⬜ | |
| 22 | Anticipo/Refuerzo | ⬜ | |
| 23 | Manzana letras | ⬜ | |
| 24 | Año en conceptos | ⬜ | |
| 25 | Interés col. IVA 10% | ⬜ | |
| 26 | Fondo PDF | ⬜ | |
| 27 | Sin cuotas no rompe | ⬜ | |
| 28 | Firma según sexo | ⬜ | |
| 29 | Usuario sin contraseña | ⬜ | |
| 30 | Estado cuotas | ⬜ | |
| 31 | Planilla propietario | ⬜ | |
| 32 | Select sin valor | ⬜ | |

**Leyenda:** ✅ Pasó | ❌ Falló | ⬜ Pendiente

---

## 🐛 BUGS ENCONTRADOS

| # | Prueba | Descripción del Bug | Prioridad |
|---|--------|---------------------|-----------|
| | | | |

---

**Probado por:** _________________  
**Fecha:** _________________  
**Versión:** 1.1.0
