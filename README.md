# Sistema de Gestión de Loteamiento (SGA)

Sistema completo de gestión comercial para loteamientos desarrollado con React + TypeScript, Vite, shadcn/ui y Material-UI.

## 🚀 Características

### Módulos Implementados

1. **Gestión Comercial**

   - Registro unificado de operaciones de venta
   - Gestión de datos del cliente
   - Configuración de planes de pago
   - Cálculo automático de precios, IVA y comisiones

2. **Tesorería y Cobranzas**

   - Registro de pagos de cuotas
   - Consulta de vencimientos
   - Gestión de cuotas pendientes
   - Cálculo automático de totales

3. **Catálogos Centralizados**

   - Administración de fracciones
   - Definición de lotes con superficies
   - Gestión de clientes
   - Registro de vendedores
   - Tipos de comisión

4. **Reportes**

   - Estado de cuenta
   - Clientes para reclamo
   - Comisión de vendedores
   - Ventas y cobranzas por período
   - Lotes disponibles

5. **Configuración**
   - Parámetros de deducciones
   - Configuración de IVA
   - Control de numeradores
   - Backup automático

## 📦 Tecnologías

- **React 18** - Framework UI
- **TypeScript** - Tipado estático
- **Vite** - Build tool
- **React Router** - Navegación
- **shadcn/ui** - Componentes UI
- **Material-UI DataGrid** - Tablas avanzadas
- **Tailwind CSS** - Estilos
- **React Hook Form** - Gestión de formularios
- **Zustand** - Estado global
- **Zod** - Validación de esquemas

## 🛠️ Instalación

\`\`\`bash

# Instalar dependencias

npm install

# Iniciar servidor de desarrollo

npm run dev

# Compilar para producción

npm run build

# Vista previa de producción

npm run preview
\`\`\`

## 🔧 Configuración

1. Copiar `.env.example` a `.env`:
   \`\`\`bash
   cp .env.example .env
   \`\`\`

2. Configurar la URL de tu API en `.env`:
   \`\`\`
   VITE_API_URL=http://tu-api.com/api
   \`\`\`

## 📡 Integración con Backend

El sistema está preparado para conectarse con tu backend a través del servicio `apiService` en `src/services/api.ts`.

### Endpoints esperados:

#### Fracciones

- `GET /api/fracciones` - Listar fracciones
- `GET /api/fracciones/:id` - Obtener fracción
- `POST /api/fracciones` - Crear fracción
- `PUT /api/fracciones/:id` - Actualizar fracción
- `DELETE /api/fracciones/:id` - Eliminar fracción

#### Lotes

- `GET /api/lotes` - Listar lotes
- `GET /api/lotes/:id` - Obtener lote
- `POST /api/lotes` - Crear lote
- `PUT /api/lotes/:id` - Actualizar lote

#### Clientes

- `GET /api/clientes` - Listar clientes
- `GET /api/clientes/:id` - Obtener cliente
- `POST /api/clientes` - Crear cliente
- `PUT /api/clientes/:id` - Actualizar cliente

#### Vendedores

- `GET /api/vendedores` - Listar vendedores
- `POST /api/vendedores` - Crear vendedor

#### Ventas

- `GET /api/ventas` - Listar ventas
- `GET /api/ventas/:id` - Obtener venta
- `POST /api/ventas` - Crear venta
- `PUT /api/ventas/:id` - Actualizar venta

#### Cuotas

- `GET /api/cuotas?ventaId=:id` - Listar cuotas de una venta
- `GET /api/cuotas/pendientes?clienteId=:id` - Cuotas pendientes

#### Pagos

- `POST /api/pagos` - Registrar pago
- `GET /api/pagos?ventaId=:id` - Listar pagos

#### Reportes

- `GET /api/reportes/estado-cuenta/:clienteId` - Estado de cuenta
- `GET /api/reportes/clientes-reclamo` - Clientes morosos
- `GET /api/reportes/comision-vendedores` - Comisiones

#### Configuraci��n

- `GET /api/configuracion` - Obtener configuración
- `PUT /api/configuracion` - Actualizar configuración
- `POST /api/configuracion/backup` - Ejecutar backup

## 📁 Estructura del Proyecto

\`\`\`
src/
├── components/
│ ├── layout/
│ │ └── MainLayout.tsx
│ └── ui/
│ ├── button.tsx
│ ├── input.tsx
│ ├── select.tsx
│ └── ... (componentes shadcn)
├── pages/
│ ├── Dashboard.tsx
│ ├── ventas/
│ │ └── RegistroVenta.tsx
│ ├── cobranzas/
│ │ └── GestionCobranzas.tsx
│ ├── catalogos/
│ │ └── Catalogos.tsx
│ ├── reportes/
│ │ └── Reportes.tsx
│ └── configuracion/
│ └── Configuracion.tsx
├── services/
│ └── api.ts
├── store/
│ └── useStore.ts
├── types/
│ └── index.ts
├── lib/
│ └── utils.ts
├── App.tsx
└── main.tsx
\`\`\`

## 🎨 Características de UI

- **Diseño Responsivo** - Adaptable a diferentes tamaños de pantalla
- **Tema Personalizable** - Sistema de tokens de diseño con Tailwind
- **Validaciones en Tiempo Real** - Feedback inmediato al usuario
- **Cálculos Automáticos** - Precios, IVA, comisiones, totales
- **Tablas Avanzadas** - Ordenamiento, filtrado, paginación con MUI DataGrid
- **Navegación Intuitiva** - Sidebar con rutas claramente identificadas

## 🔐 Seguridad

- Validación de datos con Zod
- Tipado estático con TypeScript
- Sanitización de inputs
- Manejo de errores centralizado

## 📝 Notas de Desarrollo

- Todos los componentes están tipados con TypeScript
- Los formularios usan React Hook Form para mejor rendimiento
- El estado global se maneja con Zustand (ligero y simple)
- Las tablas complejas usan MUI DataGrid como solicitado
- Los componentes UI base son de shadcn/ui
- Preparado para i18n (internacionalización) si se requiere

## 🤝 Contribución

Este es un sistema empresarial completo. Para agregar nuevas funcionalidades:

1. Agregar tipos en `src/types/index.ts`
2. Crear servicios API en `src/services/api.ts`
3. Implementar componentes en `src/pages/`
4. Actualizar rutas en `src/App.tsx`

## 📄 Licencia

Proyecto privado - Todos los derechos reservados
