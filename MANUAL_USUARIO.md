# 📖 Manual de Usuario - Sistema de Gestión de Loteamiento (SGA)

## Índice

1. [Introducción](#introducción)
2. [Primeros Pasos](#primeros-pasos)
3. [Configuración Inicial (Base de Datos)](#configuración-inicial-base-de-datos)
4. [Registro de Ventas](#registro-de-ventas)
5. [Gestión de Cobranzas](#gestión-de-cobranzas)
6. [Cierre de Caja](#cierre-de-caja)
7. [Reportes](#reportes)
8. [Configuración del Sistema](#configuración-del-sistema)
9. [Sistema de Permisos](#sistema-de-permisos)
10. [Backup y Restauración](#backup-y-restauración)
11. [Flujo Completo de Trabajo](#flujo-completo-de-trabajo)
12. [Preguntas Frecuentes](#preguntas-frecuentes)

---

## Introducción

El **Sistema de Gestión de Loteamiento (SGA)** es una aplicación de escritorio diseñada para administrar la venta de lotes, el cobro de cuotas y el control de caja de una empresa inmobiliaria.

### ¿Qué puedo hacer con este sistema?

- ✅ Registrar fracciones (terrenos) y sus lotes
- ✅ Administrar clientes y vendedores
- ✅ Realizar ventas de lotes (contado o crédito)
- ✅ Cobrar cuotas mensuales
- ✅ Realizar cierres de caja diarios
- ✅ Generar reportes y documentos
- ✅ Configurar permisos por usuario y pantalla
- ✅ Realizar backups automáticos y restaurar datos

---

## Primeros Pasos

### Iniciar Sesión

1. Abra la aplicación **SGA Loteamiento** desde el escritorio o menú de inicio
2. Ingrese su **usuario** y **contraseña**
3. Haga clic en **"Iniciar Sesión"**

> 💡 **Tip:** Si olvidó su contraseña, contacte al administrador del sistema.

### Pantalla Principal (Dashboard)

Al iniciar sesión verá el **Dashboard** con:
- Resumen de ventas del mes
- Cobranzas del día
- Lotes disponibles
- Accesos rápidos a las funciones principales

---

## Configuración Inicial (Base de Datos)

> ⚠️ **IMPORTANTE:** Antes de poder realizar ventas, debe configurar la base de datos en este orden:

### Orden de Configuración

```
1️⃣ Fracciones → 2️⃣ Lotes → 3️⃣ Clientes → 4️⃣ Vendedores → 5️⃣ Tipos de Comisión
```

Para acceder: **Menú lateral → Base de Datos**

---

### 1️⃣ Crear una Fracción

Una **fracción** es el terreno grande que se divide en lotes.

**Pasos:**

1. Vaya a **Base de Datos → Fracciones**
2. Haga clic en **"+ Agregar Fracción"**
3. Complete los datos:

| Campo | Descripción | Ejemplo |
|-------|-------------|---------|
| Número | Código único de la fracción | F-001 |
| Nombre | Nombre descriptivo | Fracción San José |
| Departamento | Departamento donde está ubicada | Central |
| Distrito | Distrito/Ciudad | Luque |
| Número de Finca | Número registral | 12345 |
| Número de Padrón | Número de padrón municipal | 67890 |
| Cantidad de Manzanas | Cuántas manzanas tiene | 5 |
| Cantidad de Lotes | Total de lotes | 50 |
| Superficie Lotes (m²) | Metros cuadrados de lotes | 25000 |
| Superficie Calles (m²) | Metros cuadrados de calles | 3000 |
| Superficie Plaza (m²) | Metros cuadrados de plazas | 500 |
| Resolución Municipal | Número de resolución | RES-2024-001 |
| Propietarios | Nombres de propietarios | Juan Pérez, María López |
| % Comisión Administración | Porcentaje para administración | 5 |
| % Comisión Venta | Porcentaje para vendedor | 3 |
| Notas | Observaciones adicionales | Cerca de ruta principal |

4. Haga clic en **"Guardar"**

---

### 2️⃣ Crear Lotes

Los **lotes** son las parcelas individuales dentro de una fracción.

**Pasos:**

1. Vaya a **Base de Datos → Lotes**
2. Haga clic en **"+ Agregar Lote"**
3. Complete los datos:

| Campo | Descripción | Ejemplo |
|-------|-------------|---------|
| Fracción | Seleccione la fracción | Fracción San José |
| Manzana | Número de manzana | 1 |
| Número de Lote | Número del lote | 5 |
| Cuenta Catastral | Cuenta municipal | 001-002-003 |
| Precio (Gs.) | Precio de venta | 50.000.000 |
| Estado | Estado del lote | Libre |
| Frente (m) | Metros de frente | 12 |
| Fondo (m) | Metros de fondo | 30 |
| Lado A (m) | Medida lado A | 12 |
| Lado B (m) | Medida lado B | 12 |
| Lindero Norte | Colindante norte | Lote 4 |
| Lindero Sur | Colindante sur | Lote 6 |
| Lindero Este | Colindante este | Calle Principal |
| Lindero Oeste | Colindante oeste | Lote 15 |

4. Haga clic en **"Guardar"**

**Estados de Lote:**
- 🟢 **Libre** - Disponible para venta
- 🟡 **Reservado** - Apartado temporalmente
- 🔴 **Vendido** - Ya tiene dueño
- ⚫ **Cancelado** - Venta cancelada

---

### 3️⃣ Registrar Clientes

Los **clientes** son las personas que comprarán los lotes.

**Pasos:**

1. Vaya a **Base de Datos → Clientes**
2. Haga clic en **"+ Agregar Cliente"**
3. Complete los datos:

| Campo | Descripción | Obligatorio |
|-------|-------------|-------------|
| Nombre | Nombres del cliente | ✅ Sí |
| Apellido | Apellidos del cliente | ✅ Sí |
| Cédula (C.I.) | Número de documento | ✅ Sí |
| Fecha de Nacimiento | Fecha de nacimiento | No |
| País | País de origen | No |
| Estado Civil | Soltero/Casado/etc. | No |
| Sexo | Masculino/Femenino | No |
| Dirección Particular | Domicilio | No |
| Teléfono Particular | Teléfono fijo | No |
| Teléfono Móvil | Celular | ✅ Sí |
| Dirección Laboral | Lugar de trabajo | No |
| Teléfono Laboral | Teléfono trabajo | No |
| Notas | Observaciones | No |

4. Haga clic en **"Guardar"**

> 💡 **Tip:** El código del cliente se genera automáticamente.

---

### 4️⃣ Registrar Vendedores

Los **vendedores** son los agentes que realizan las ventas.

**Pasos:**

1. Vaya a **Base de Datos → Vendedores**
2. Haga clic en **"+ Agregar Vendedor"**
3. Complete los datos:

| Campo | Descripción | Obligatorio |
|-------|-------------|-------------|
| Nombre | Nombre completo | ✅ Sí |
| Cédula (C.I.) | Número de documento | ✅ Sí |
| Teléfono | Número de contacto | No |
| Dirección | Domicilio | No |
| Iniciales | Abreviatura (ej: JP) | No |
| Activo | Si está activo o no | No |

4. Haga clic en **"Guardar"**

---

### 5️⃣ Configurar Tipos de Comisión (Opcional)

Define los planes de comisión para los vendedores.

**Pasos:**

1. Vaya a **Base de Datos → Comisiones**
2. Haga clic en **"+ Agregar Comisión"**
3. Complete:

| Campo | Descripción | Ejemplo |
|-------|-------------|---------|
| Código | Identificador | COM-001 |
| Descripción | Nombre del plan | Comisión Estándar |
| Porcentaje | % de comisión | 3 |
| Cuotas | En cuántas cuotas se paga | 3 |
| Vigente | Si está activo | ✅ |

4. Haga clic en **"Guardar"**

---

## Registro de Ventas

> ⚠️ **Requisitos previos:**
> - ✅ Tener fracciones creadas
> - ✅ Tener lotes disponibles (estado "Libre")
> - ✅ Tener clientes registrados
> - ✅ Tener vendedores registrados

### Crear una Nueva Venta

**Pasos:**

1. Vaya a **Menú → Gestión Comercial**
2. Haga clic en **"+ Nueva Venta"**

### Pestaña 1: Datos Generales

Complete la información del lote:

| Campo | Descripción | Ejemplo |
|-------|-------------|---------|
| Fracción | Seleccione la fracción | Fracción San José |
| Manzana | Número de manzana | 1 |
| Lote | Seleccione el lote | Lote 5 |
| Vendedor | Quien realiza la venta | Juan Pérez |
| Precio | Precio del lote | 50.000.000 |
| Descuento (%) | Descuento aplicado | 0 |
| IVA (%) | Porcentaje de IVA | 10 |
| Forma de Pago | Contado o Crédito | Crédito |

> 💡 Si es **Crédito**, aparecerán campos adicionales para el plan de pagos.

### Pestaña 2: Datos del Cliente

Seleccione el cliente:

1. Use el **buscador** para encontrar el cliente
2. Puede buscar por nombre, apellido o cédula
3. Si el cliente no existe, vaya a Catálogos para crearlo primero

### Pestaña 3: Plan de Pagos (Solo para Crédito)

Configure las cuotas:

| Campo | Descripción | Ejemplo |
|-------|-------------|---------|
| Cantidad de Cuotas | Número de pagos | 60 |
| Fecha de Inicio | Primera cuota | 01/02/2025 |
| Día de Vencimiento | Día del mes | 5 |
| Cobrar Interés | ¿Aplica interés? | ✅ Sí |
| % Interés Mensual | Tasa de interés | 1.5 |
| IVA sobre Interés | ¿IVA al interés? | ✅ Sí |

4. Verifique la **tabla de cuotas generada**
5. Haga clic en **"Guardar Venta"**

### Estados de Venta

- 📝 **Reserva** - Venta en proceso
- ✅ **Vendido** - Venta confirmada
- ❌ **Cancelado** - Venta anulada

---

## Gestión de Cobranzas

> ⚠️ **Requisitos previos:**
> - ✅ Tener ventas registradas con cuotas pendientes

### ¿Qué es una cobranza?

Una **cobranza** es el registro de un pago de cuota(s) que realiza un cliente.

### Registrar un Cobro

**Pasos:**

1. Vaya a **Menú → Tesorería**
2. Haga clic en **"+ Generar Nuevo Cobro"**

### Paso 1: Buscar el Cliente/Venta

Use el buscador para encontrar al cliente:

- **Por Nombre:** Escriba el nombre del cliente
- **Por Cédula:** Escriba el número de documento
- **Por Número de Venta:** Escriba el código de venta

El sistema mostrará:
- Datos del cliente
- Información del lote
- Cuotas pendientes

### Paso 2: Seleccionar Cuotas a Cobrar

1. Marque las cuotas que el cliente va a pagar (puede ser una o varias)
2. El sistema calculará automáticamente el total

### Paso 3: Completar Datos del Pago

| Campo | Descripción | Ejemplo |
|-------|-------------|---------|
| Fecha de Cobro | Fecha del pago | 10/12/2025 |
| Cobrador | Quien recibe el pago | Oficina / Nombre |
| Concepto | Descripción automática | Pago cuota Diciembre 2025 |
| Tipo de Pago | Normal o Adelantado | Normal |

### Paso 4: Verificar Importes

El sistema muestra el desglose:

| Concepto | Valor |
|----------|-------|
| Capital | Gs. 800.000 |
| Interés | Gs. 12.000 |
| IVA | Gs. 81.200 |
| **Total a Cobrar** | **Gs. 893.200** |

### Paso 5: Guardar y Generar Recibo

1. Haga clic en **"Guardar Cobro"**
2. El sistema le preguntará si desea imprimir el recibo
3. Puede imprimir:
   - 🧾 **Factura/Recibo**
   - 📄 **Estado de Cuenta**

---

## Cierre de Caja

> ⚠️ **Requisitos previos:**
> - ✅ Tener cobranzas registradas en el día

### ¿Qué es el Cierre de Caja?

El **cierre de caja** consolida todas las cobranzas del día y genera una planilla de control.

### Realizar un Cierre de Caja

**Pasos:**

1. Vaya a **Menú → Cierre de Caja**
2. Verá un resumen de las cobranzas pendientes de cierre:

| Información | Descripción |
|-------------|-------------|
| Cantidad de Cobranzas | Número de cobros del día |
| Total Cobrado | Suma total recaudada |
| Total IVA | IVA de las cobranzas |
| Total Intereses | Intereses cobrados |

3. Agregue **Observaciones** si lo desea
4. Haga clic en **"Realizar Cierre de Caja"**
5. El sistema generará un **Número de Planilla**

### Imprimir Planilla de Caja

1. En la lista de cierres, busque el cierre deseado
2. Haga clic en el ícono de **impresora** 🖨️
3. Se generará un PDF con el detalle del cierre

---

## Reportes

El sistema cuenta con múltiples reportes para análisis y control de la gestión.

### Acceder a Reportes

1. Vaya a **Menú → Reportes**
2. Seleccione el tipo de reporte que necesita
3. Configure los filtros según sus necesidades
4. Haga clic en **"Generar Reporte"**

### Tipos de Reportes Disponibles

#### 📊 Estado de Cuenta
Muestra el detalle completo de pagos y saldos de un cliente.

**Filtros:**
- Cliente (obligatorio)
- Venta específica (opcional)
- Incluir: Todas / Pendientes / Pagadas

**Contenido:**
- Resumen de la venta
- Detalle de todas las cuotas
- Estado de cada cuota (Pagada/Pendiente/Vencida)
- Saldo total pendiente

---

#### 📋 Registro de Lotes
Lista todos los lotes con su información completa.

**Filtros:**
- Fracción (opcional)

**Contenido:**
- Fracción, Manzana, Lote
- Superficie y precio
- Estado del lote
- Observaciones

---

#### 💰 Comisión de Vendedores
Calcula las comisiones a pagar a los vendedores.

**Filtros:**
- Fecha desde / hasta
- Vendedor (opcional)
- Fracción (opcional)

**Contenido:**
- Comisiones por vendedor
- Detalle de ventas
- Total general de comisiones

---

#### 📈 Ventas por Período
Resumen de ventas realizadas en un rango de fechas.

**Filtros:**
- Fecha desde / hasta (obligatorio)
- Fracción (opcional)
- Vendedor (opcional)
- Estado de cuotas (opcional)

**Contenido:**
- Lista de ventas
- Montos totales
- Cantidad de cuotas
- Forma de pago

---

#### 💵 Cobranzas por Período
Detalle de todos los cobros realizados.

**Filtros:**
- Fecha desde / hasta (obligatorio)
- Fracción (opcional)
- Estado: Todas / Pendientes / Pagadas

**Contenido:**
- Lista de cobranzas
- Totales por concepto (Capital, Interés, IVA)
- Resumen general

---

#### 🏘️ Lotes Disponibles
Lista de lotes que están disponibles para venta.

**Filtros:**
- Fracción (opcional)

**Contenido:**
- Fracción, Manzana, Lote
- Superficie
- Precio
- Estado

---

#### ⚠️ Clientes Atrasados
Lista de clientes con cuotas vencidas.

**Filtros:**
- Fecha de corte (obligatorio)
- Fracción (opcional)

**Contenido:**
- Datos del cliente
- Cuotas vencidas
- Monto total adeudado
- Días de atraso

---

#### 📞 Clientes para Reclamo
Clientes con cuotas vencidas para seguimiento.

**Filtros:**
- Fecha de corte (obligatorio)
- Fracción (opcional)
- Incluir teléfono y dirección (opcional)

**Contenido:**
- Datos de contacto
- Cuotas vencidas
- Último pago realizado
- Monto adeudado

---

#### 📊 Saldo por Fracción
Resumen de saldos pendientes agrupados por fracción.

**Filtros:**
- Fracción (obligatorio)
- Fecha de corte (obligatorio)

**Contenido:**
- Saldo total por fracción
- Cantidad de clientes
- Monto pendiente

---

#### 📅 Cuadro Anual de Ingresos
Resumen de ingresos mensuales por año.

**Filtros:**
- Año (obligatorio)

**Contenido:**
- Ingresos por mes
- Total anual
- Promedio mensual

---

#### 🔄 Consulta de Transferencias
Historial de transferencias de lotes entre clientes.

**Filtros:**
- Cliente (opcional)
- Fracción (opcional)
- Fecha desde / hasta (opcional)

**Contenido:**
- Cliente anterior y nuevo
- Fecha de transferencia
- Detalles del lote
- Observaciones

---

#### 📄 Planilla de Caja
Detalle de cobranzas de un día específico.

**Filtros:**
- Fecha (obligatorio)

**Contenido:**
- Lista de cobranzas del día
- Totales por concepto
- Resumen general

---

#### 🏠 Rendición al Propietario
Reporte de pagos y comisiones para propietarios de fracciones.

**Filtros:**
- Fracción (obligatorio)
- Fecha desde / hasta (obligatorio)

**Contenido:**
- Pagos realizados
- Comisiones aplicadas
- Totales por mes
- Resumen por fracción

---

#### 👥 Clientes por Fracción
Lista de todos los clientes que tienen lotes en una fracción.

**Filtros:**
- Fracción (obligatorio)

**Contenido:**
- Datos del cliente
- Información del lote
- Estado de la venta

---

> 💡 **Tip:** Todos los reportes se generan en formato PDF y pueden ser impresos o guardados.

---

## Configuración del Sistema

El sistema permite configurar parámetros importantes para el funcionamiento correcto.

### Acceder a Configuración

1. Vaya a **Menú → Configuración**
2. Seleccione la pestaña que desea configurar

### Pestañas de Configuración

#### 💰 Deducciones
Configura los parámetros de deducciones aplicables.

| Campo | Descripción |
|-------|-------------|
| Resolución | Número de resolución municipal |
| Porcentaje | % de deducción aplicable |
| Fecha de Resolución | Fecha de la resolución |
| Fecha de Vigencia | Desde cuándo aplica |
| Vigente | Activar/desactivar deducciones |

---

#### 💸 Intereses
Configura los parámetros de intereses y IVA.

| Campo | Descripción |
|-------|-------------|
| IVA sobre Cuotas | % de IVA aplicable a cuotas |
| IVA sobre Intereses | % de IVA aplicable a intereses |
| Aplicar Desde | Fecha desde cuando aplicar |
| Mantener Config Antigua | Conservar configuración anterior |

---

#### 🔢 Numeradores
Control de numeración de facturas y contratos.

**Facturas:**
- Número actual de factura
- Formato de numeración
- Reiniciar anualmente

**Contratos:**
- Número actual de contrato
- Formato de numeración
- Reiniciar anualmente

---

#### 💾 Backup
Configuración de respaldos automáticos.

| Campo | Descripción |
|-------|-------------|
| Frecuencia | Diario / Semanal / Mensual / Manual |
| Hora de Backup | Hora programada (ej: 02:00) |
| Ubicación | Carpeta donde guardar (vacío = instalación) |
| Comprimir | Siempre en formato ZIP |
| Backup en Nube | Activar backup en nube (NEON) |

**Backup Automático:**
- El sistema puede realizar backups automáticos diarios
- Para configurar backup independiente del sistema, ejecute el script `crear_tarea_backup_windows.bat` como administrador
- Los backups se guardan en la carpeta `backups` del directorio de instalación

**Restaurar Backup:**
1. Vaya a **Configuración → Backup**
2. Haga clic en **"Restaurar desde Backup"**
3. Seleccione el archivo `.zip` del backup
4. Confirme la restauración
5. **Importante:** Reinicie la aplicación después de restaurar

> ⚠️ **Advertencia:** La restauración reemplazará toda la base de datos actual. Se creará un respaldo automático antes de restaurar.

---

#### 🌍 Países
Gestión de países para registro de clientes.

- Agregar nuevos países
- Eliminar países no utilizados

---

#### 📝 Contratos
Configuración de plantillas y formatos de contratos.

---

> 💡 **Tip:** Solo los administradores pueden modificar la configuración del sistema.

---

## Sistema de Permisos

El sistema cuenta con un control granular de permisos por pantalla y acción.

### Niveles de Acceso

| Nivel | Descripción | Permisos |
|-------|-------------|----------|
| 1 | Administrador | Acceso total a todas las funciones |
| 2 | Supervisor | Acceso configurable por pantalla |
| 3 | Operador | Acceso configurable por pantalla |
| 4 | Consulta | Solo lectura (configurable) |

### Acciones Disponibles

Para cada pantalla, se pueden configurar las siguientes acciones:

- **Listar:** Ver la lista de registros
- **Agregar:** Crear nuevos registros
- **Ver:** Ver detalles de un registro
- **Editar:** Modificar registros existentes
- **Eliminar:** Eliminar registros

### Configurar Permisos

> ⚠️ **Solo administradores pueden configurar permisos.**

**Pasos:**

1. Vaya a **Menú → Configuración → Permisos**
2. Seleccione la **pantalla** que desea configurar
3. Para cada **nivel de acceso** (2, 3, 4), marque las acciones permitidas:
   - ✅ Listar
   - ✅ Agregar
   - ✅ Ver
   - ✅ Editar
   - ✅ Eliminar
4. Haga clic en **"Guardar Configuración"**

### Comportamiento por Defecto

- **Sin configuración:** Todos los usuarios tienen acceso completo
- **Con configuración:** Solo las acciones marcadas estarán disponibles
- **Administradores (Nivel 1):** Siempre tienen acceso total, independientemente de la configuración

### Pantallas Configurables

- Dashboard
- Gestión Comercial (Ventas)
- Tesorería (Cobranzas)
- Cierre de Caja
- Base de Datos (Catálogos)
- Reportes
- Configuración

### Restricciones Especiales

- **Cambio de contraseñas:** Solo administradores pueden cambiar contraseñas de usuarios
- **Configuración crítica:** Algunas configuraciones del sistema solo están disponibles para administradores

---

## Backup y Restauración

El sistema cuenta con funcionalidades de backup automático y restauración de datos.

### Backup Automático

El sistema puede realizar backups automáticos de la base de datos.

#### Configuración desde la Interfaz

1. Vaya a **Configuración → Backup**
2. Configure:
   - **Frecuencia:** Diario / Semanal / Mensual / Manual
   - **Hora:** Hora en que se ejecutará (formato 24h, ej: 02:00)
   - **Ubicación:** Carpeta donde guardar (dejar vacío para usar carpeta de instalación)
3. Haga clic en **"Guardar Configuración"**

#### Backup Independiente del Sistema

Para que el backup se ejecute automáticamente **sin necesidad de tener el sistema abierto**:

1. Vaya a la carpeta `backend` de la instalación
2. Busque el archivo `crear_tarea_backup_windows.bat`
3. Haga clic derecho y seleccione **"Ejecutar como administrador"**
4. El script creará una tarea programada en Windows
5. La tarea se ejecutará diariamente a las 2:00 AM (o la hora configurada)

> 💡 **Tip:** Los backups se guardan en la carpeta `backups` del directorio de instalación.

#### Backup Manual

1. Vaya a **Configuración → Backup**
2. Haga clic en **"Ejecutar Backup Manual"**
3. El sistema creará un archivo `.zip` con la base de datos
4. El archivo se guardará en la ubicación configurada

### Restaurar desde Backup

> ⚠️ **Importante:** La restauración reemplazará toda la base de datos actual. Se creará un respaldo automático antes de restaurar.

**Pasos:**

1. Vaya a **Configuración → Backup**
2. Haga clic en **"Restaurar desde Backup"**
3. Seleccione el archivo `.zip` del backup que desea restaurar
4. Confirme la restauración en el diálogo
5. **Reinicie la aplicación** después de restaurar

**Nota:** Solo se pueden restaurar backups de bases de datos SQLite. Si usa PostgreSQL, contacte al administrador.

### Ubicación de Backups

- **Por defecto:** `[Directorio de Instalación]/backups/`
- **Formato de archivo:** `backup_YYYYMMDD_HHMMSS.zip`
- **Retención:** El sistema mantiene backups de los últimos 30 días automáticamente

### Verificar Último Backup

En la pantalla de **Configuración → Backup**, puede ver la fecha y hora del último backup realizado.

---

## Flujo Completo de Trabajo

### Diagrama del Flujo Diario

```
┌─────────────────────────────────────────────────────────────────┐
│                    FLUJO DE TRABAJO DIARIO                       │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  MAÑANA                                                         │
│  ┌──────────────────┐                                           │
│  │  Iniciar Sesión  │                                           │
│  └────────┬─────────┘                                           │
│           │                                                      │
│           ▼                                                      │
│  ┌──────────────────┐                                           │
│  │ Revisar Dashboard│ ← Ver resumen del día anterior            │
│  └────────┬─────────┘                                           │
│           │                                                      │
│  DURANTE EL DÍA                                                 │
│           │                                                      │
│           ▼                                                      │
│  ┌──────────────────┐    ┌──────────────────┐                   │
│  │ Registrar Ventas │ o  │ Cobrar Cuotas    │                   │
│  │   (si hay)       │    │   (si hay)       │                   │
│  └──────────────────┘    └──────────────────┘                   │
│                                                                  │
│  FIN DEL DÍA                                                    │
│           │                                                      │
│           ▼                                                      │
│  ┌──────────────────┐                                           │
│  │  Cierre de Caja  │ ← Consolidar cobranzas del día            │
│  └────────┬─────────┘                                           │
│           │                                                      │
│           ▼                                                      │
│  ┌──────────────────┐                                           │
│  │ Imprimir Planilla│ ← Guardar como respaldo                   │
│  └──────────────────┘                                           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Resumen de Pasos

| Paso | Acción | ¿Cuándo? |
|------|--------|----------|
| 1 | Configurar Base de Datos | Solo una vez (inicial) |
| 2 | Registrar Ventas | Cuando hay nuevas ventas |
| 3 | Cobrar Cuotas | Cuando clientes pagan |
| 4 | Cierre de Caja | Al final de cada día |

---

## Preguntas Frecuentes

### ❓ No puedo crear una venta, ¿qué hago?

**Verifique:**
1. ¿Tiene fracciones creadas? → Vaya a Base de Datos → Fracciones
2. ¿Tiene lotes en estado "Libre"? → Vaya a Base de Datos → Lotes
3. ¿Tiene clientes registrados? → Vaya a Base de Datos → Clientes
4. ¿Tiene vendedores registrados? → Vaya a Base de Datos → Vendedores

### ❓ ¿Cómo busco un cliente para cobrar?

En la pantalla de Cobranzas, puede buscar por:
- Nombre o apellido
- Número de cédula
- Número de venta

### ❓ ¿Puedo cobrar varias cuotas a la vez?

**Sí.** En el formulario de cobranza, marque todas las cuotas que el cliente desea pagar.

### ❓ ¿Qué pasa si me equivoco en una cobranza?

Contacte al administrador del sistema para anular la cobranza.

### ❓ ¿Es obligatorio hacer cierre de caja?

**Recomendado.** El cierre de caja ayuda a controlar el dinero recaudado cada día.

### ❓ ¿Puedo ver cobranzas de días anteriores?

**Sí.** En la lista de cobranzas puede ver el historial completo.

### ❓ ¿Cómo genero un reporte?

Vaya a **Menú → Reportes** y seleccione el tipo de reporte que necesita. Configure los filtros según sus necesidades y haga clic en "Generar Reporte".

### ❓ ¿Cómo configuro los permisos de un usuario?

Solo los administradores pueden configurar permisos. Vaya a **Configuración → Permisos**, seleccione la pantalla y configure las acciones permitidas para cada nivel de acceso.

### ❓ ¿Cómo hago un backup de la base de datos?

Puede hacer un backup manual desde **Configuración → Backup → Ejecutar Backup Manual**, o configurar backups automáticos. Para backups independientes del sistema, ejecute el script `crear_tarea_backup_windows.bat` como administrador.

### ❓ ¿Cómo restauro un backup?

Vaya a **Configuración → Backup → Restaurar desde Backup**, seleccione el archivo `.zip` del backup y confirme. **Importante:** Reinicie la aplicación después de restaurar.

### ❓ ¿Qué pasa si olvido mi contraseña?

Contacte al administrador del sistema. Solo los administradores pueden cambiar contraseñas de usuarios.

### ❓ ¿Puedo ver reportes de períodos anteriores?

**Sí.** Todos los reportes permiten seleccionar rangos de fechas para ver información histórica.

### ❓ ¿El sistema funciona sin conexión a internet?

**Sí.** El sistema funciona completamente sin conexión a internet. Solo requiere conexión si usa PostgreSQL en la nube o backups en nube.

---

## Contacto y Soporte

Si tiene dudas o problemas con el sistema:

📧 **Email:** diegovillalbacent1234@gmail.com  
📞 **Teléfono:** (0971) 198996  
🕐 **Horario:** Lunes a Viernes, 8:00 - 17:00

---

*Manual de Usuario - Sistema de Gestión de Loteamiento v1.1*  
*Última actualización: Diciembre 2025*

---

## Changelog

### Versión 1.1 (Diciembre 2025)

**Nuevas Funcionalidades:**
- ✅ Sistema de permisos granular por pantalla y acción
- ✅ Backup automático configurable
- ✅ Restauración de backups desde la interfaz
- ✅ Backup independiente del sistema (Tareas programadas de Windows)
- ✅ Múltiples reportes mejorados (Consulta Transferencias, Rendición al Propietario, etc.)
- ✅ Configuración avanzada de comisiones por fracción (Administración y Venta)
- ✅ Mejoras en la interfaz de reportes con filtros dinámicos

**Mejoras:**
- Mejor manejo de errores en reportes
- Logging mejorado para depuración
- Validaciones adicionales en formularios
- Optimización de consultas a la base de datos
