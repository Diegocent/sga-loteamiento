# Mapeo de Endpoints - Frontend a Backend

## CATÁLOGOS

### Fracciones
- **GET** `/api/catalogos/fracciones` - Listar todas las fracciones
  - Frontend: Tabla en tab "Fracciones"
  - Respuesta: `[{id, numero, nombre, distrito, numeroLotes, ...}]`

- **POST** `/api/catalogos/fracciones` - Crear fracción
  - Frontend: Formulario "Agregar Fracción"
  - Body: `{numero, nombre, distrito, departamento, numero_finca, ...}`

- **PUT** `/api/catalogos/fracciones/<id>` - Editar fracción
  - Frontend: Botón "Editar" en tabla

- **DELETE** `/api/catalogos/fracciones/<id>` - Eliminar fracción
  - Frontend: Botón "Eliminar" en tabla

### Lotes
- **GET** `/api/catalogos/lotes` - Listar todos los lotes
  - Frontend: Tabla en tab "Lotes"
  - Respuesta: `[{fraccion, manzana, lote, precio, estado, ...}]`

- **POST** `/api/catalogos/lotes` - Crear lote
  - Frontend: Formulario "Agregar Lote" con tabs "General" y "Superficie"
  - Body: `{fraccion_id, manzana, lote, precio, estado, superficie, linderos}`

- **PUT** `/api/catalogos/lotes/<id>` - Editar lote

- **DELETE** `/api/catalogos/lotes/<id>` - Eliminar lote

### Clientes
- **GET** `/api/catalogos/clientes` - Listar todos los clientes
  - Frontend: Tabla en tab "Clientes"
  - Respuesta: `[{codigo, nombre, apellido, ci, telefono, ...}]`

- **POST** `/api/catalogos/clientes` - Crear cliente
  - Frontend: Formulario con "Información Personal" y "Datos de Contacto"
  - Body: `{codigo, nombre, apellido, cedula, fecha_nacimiento, pais, estado_civil, direccion_particular, telefono_movil, ...}`

- **PUT** `/api/catalogos/clientes/<id>` - Editar cliente

- **DELETE** `/api/catalogos/clientes/<id>` - Eliminar cliente

### Vendedores
- **GET** `/api/catalogos/vendedores` - Listar vendedores
  - Frontend: Tabla en tab "Vendedores"

- **POST** `/api/catalogos/vendedores` - Crear vendedor
  - Frontend: Formulario simple
  - Body: `{codigo, nombre, ci, direccion, telefono, iniciales, activo}`

- **PUT** `/api/catalogos/vendedores/<id>` - Editar vendedor

- **DELETE** `/api/catalogos/vendedores/<id>` - Eliminar vendedor

### Tipos de Comisión
- **GET** `/api/catalogos/tipos-comision` - Listar planes de comisión
  - Frontend: Tabla en tab "Comisiones"

- **POST** `/api/catalogos/tipos-comision` - Crear plan
  - Frontend: Formulario con porcentaje, cuotas, vigencia
  - Body: `{codigo, descripcion, porcentaje, cuotas, vigente, fecha_desde}`

- **PUT** `/api/catalogos/tipos-comision/<id>` - Editar plan

- **DELETE** `/api/catalogos/tipos-comision/<id>` - Eliminar plan

### Usuarios
- **GET** `/api/catalogos/usuarios` - Listar usuarios (solo admin)
  - Frontend: Tabla en tab "Usuarios"

- **POST** `/api/catalogos/usuarios` - Crear usuario
  - Frontend: Formulario con niveles de acceso
  - Body: `{usuario, nombre, iniciales, nivel_acceso, password}`

- **PUT** `/api/catalogos/usuarios/<id>` - Editar usuario

- **DELETE** `/api/catalogos/usuarios/<id>` - Eliminar usuario

---

## COBRANZAS

### Últimas Cobranzas
- **GET** `/api/cobranzas?limit=10` - Obtener últimas cobranzas
  - Frontend: Tabla inicial cuando se abre "Gestión de Cobranzas"
  - Respuesta: `[{fecha, cliente, fraccion, cuota, monto, cobrador}]`

### Búsqueda de Cuotas por Lote
- **GET** `/api/cobranzas/cuotas-pendientes?fraccion_id=1&manzana=5&lote=10`
  - Frontend: Se ejecuta al presionar Enter 2 veces en "Identificación Rápida"
  - Respuesta: `{cliente, ventas_numero, cuotas: [{vencimiento, numeroCuota, capital, iva, interes, total}]}`

### Cuotas Pendientes por Cliente
- **GET** `/api/cobranzas/cliente/<cliente_id>/cuotas-pendientes`
  - Frontend: Popup "Consulta de Vencimientos"
  - Respuesta: `[{id, vencimiento, numeroCuota, capital, iva, interes, total}]`

### Registrar Cobranza Individual
- **POST** `/api/cobranzas` - Registrar single cobro
  - Frontend: Botón "Guardar" después de rellenar desglose de importes
  - Body: `{cuota_id, fecha_cobro, cobrador_id, concepto, importe_cuota, iva_cobrado, interes_cobrado, otros_cargos, descuento_capital, descuento_interes}`
  - Respuesta: `{numero_recibo, total_cobrado, nuevo_saldo}`

### Registrar Múltiples Cobranzas
- **POST** `/api/cobranzas/registrar-multiple` - Registrar varias cuotas
  - Frontend: Botón "Guardar" cuando hay múltiples seleccionadas
  - Body: `{cuotas_ids: [1, 2, 3], fecha_cobro, cobrador_id}`
  - Respuesta: `{recibos: [...], resumen: {cantidad, total_cobrado, total_iva, total_interes}}`

### Imprimir Facturas/PDFs
- **GET** `/api/cobranzas/<cobranza_id>/comprobante`
  - Frontend: Botón "Imprimir Factura"

- **GET** `/api/cobranzas/<cobranza_id>/estado-cuenta`
  - Frontend: Botón "Estado de Cuenta"

---

## CONFIGURACIÓN

### Sistema (Deducciones, IVA, Numeradores, Backup, Países)
- **GET** `/api/configuracion/sistema` - Obtener toda la configuración
  - Frontend: Carga al abrir página
  - Respuesta: `{deducciones, iva_cuotas, iva_interes, numero_factura_actual, countries: []}`

- **PUT** `/api/configuracion/sistema` - Actualizar configuración
  - Frontend: Botón "Guardar Configuración"
  - Body: `{deduccion_resolucion, deduccion_porcentaje, iva_cuotas, iva_interes, numero_factura_actual, formato_numeracion, ...}`

- **POST** `/api/configuracion/backup` - Ejecutar backup manual
  - Frontend: Botón "Ejecutar Backup Ahora"

- **GET** `/api/configuracion/paises` - Listar países
  - Respuesta: `[...]`

- **POST** `/api/configuracion/paises` - Agregar país
  - Body: `{nombre}`

- **DELETE** `/api/configuracion/paises/<nombre>` - Eliminar país

---

## ESTRUCTURA DIRECTORIOS RECOMENDADA

\`\`\`
frontend/
├── src/
│   ├── pages/
│   │   ├── catalogos/
│   │   │   └── Catalogos.tsx          ✅ ACTUALIZADO
│   │   ├── cobranzas/
│   │   │   └── GestionCobranzas.tsx   ✅ ACTUALIZADO
│   │   ├── configuracion/
│   │   │   └── Configuracion.tsx      ✅ ACTUALIZADO
│   │   └── ...
│   └── services/
│       └── api.ts                      (Necesita endpoints actualizados)

backend/
├── routes/
│   ├── catalogos.py                   ✅ TIENE ENDPOINTS
│   ├── cobranzas.py                   ✅ TIENE ENDPOINTS
│   └── configuracion.py               (NECESITA CREAR)
└── ...
\`\`\`

---

## NOTAS IMPORTANTES

1. **Autenticación**: Todos los endpoints requieren JWT en header `Authorization: Bearer <token>`

2. **Permisos**:
   - Catálogos: Operador+ puede crear, Supervisor+ puede editar/eliminar
   - Usuarios: Solo Administrador
   - Configuración: Solo Administrador

3. **Estados de Cuotas**: `Pendiente`, `Pagada`, `Vencida`, `Cancelada`

4. **Formatos de Moneda**: Se envían en números, frontend formatea con `formatCurrency()`

5. **Fechas**: ISO format (YYYY-MM-DD) en ambas direcciones
