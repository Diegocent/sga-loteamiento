# Sistema de Gestión de Loteamiento (SGA)

Sistema completo de gestión comercial para loteamientos desarrollado con React + TypeScript, Vite, shadcn/ui y Material-UI.

## 🚀 Características

### Módulos Implementados

1. **Autenticación y Seguridad**
   - Sistema de login con protección de rutas
   - Gestión de usuarios con niveles de acceso
   - Sesión persistente con Zustand

2. **Gestión Comercial**
   - Registro unificado de operaciones de venta
   - Gestión de datos del cliente
   - Configuración de planes de pago
   - Cálculo automático de precios, IVA y comisiones

3. **Tesorería y Cobranzas**
   - Registro de pagos de cuotas
   - Consulta de vencimientos
   - Gestión de cuotas pendientes
   - Cálculo automático de totales

4. **Catálogos Centralizados**
   - Administración de fracciones
   - Definición de lotes con superficies
   - Gestión de clientes
   - Registro de vendedores
   - Tipos de comisión
   - **Gestión de usuarios y permisos**

5. **Reportes**
   - Estado de cuenta
   - Clientes para reclamo
   - Comisión de vendedores
   - Ventas y cobranzas por período
   - Lotes disponibles

6. **Configuración**
   - Parámetros de deducciones
   - Configuración de IVA
   - Control de numeradores
   - Backup automático

## 📦 Tecnologías

- **React 18** - Framework UI
- **TypeScript** - Tipado estático
- **Vite** - Build tool y dev server
- **React Router** - Navegación y rutas protegidas
- **shadcn/ui** - Componentes UI
- **Material-UI DataGrid** - Tablas avanzadas
- **Tailwind CSS** - Estilos
- **React Hook Form** - Gestión de formularios
- **Zustand** - Estado global y autenticación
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

## 🔐 Acceso al Sistema

**Credenciales de prueba:**
- Usuario: `admin`
- Contraseña: `admin123`

**Niveles de acceso:**
- **Nivel 1 - Administrador**: Acceso completo al sistema
- **Nivel 2 - Supervisor**: Gestión y supervisión de operaciones
- **Nivel 3 - Operador**: Operaciones diarias y registro de datos
- **Nivel 4 - Consulta**: Solo lectura, sin permisos de edición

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

#### Autenticación
- `POST /api/auth/login` - Iniciar sesión
- `POST /api/auth/logout` - Cerrar sesión
- `GET /api/auth/me` - Obtener usuario actual

#### Usuarios
- `GET /api/usuarios` - Listar usuarios
- `GET /api/usuarios/:id` - Obtener usuario
- `POST /api/usuarios` - Crear usuario
- `PUT /api/usuarios/:id` - Actualizar usuario
- `DELETE /api/usuarios/:id` - Eliminar usuario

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

#### Configuración
- `GET /api/configuracion` - Obtener configuración
- `PUT /api/configuracion` - Actualizar configuración
- `POST /api/configuracion/backup` - Ejecutar backup

## 📁 Estructura del Proyecto

\`\`\`
src/
├── components/
│   ├── layout/
│   │   └── MainLayout.tsx
│   ├── ProtectedRoute.tsx
│   └── ui/
│       ├── button.tsx
│       ├── input.tsx
│       ├── select.tsx
│       └── ... (componentes shadcn)
├── pages/
│   ├── Login.tsx
│   ├── Dashboard.tsx
│   ├── ventas/
│   │   └── RegistroVenta.tsx
│   ├── cobranzas/
│   │   └── GestionCobranzas.tsx
│   ├── catalogos/
│   │   └── Catalogos.tsx
│   ├── reportes/
│   │   └── Reportes.tsx
│   └── configuracion/
│       └── Configuracion.tsx
├── services/
│   └── api.ts
├── store/
│   └── authStore.ts
├── types/
│   └── index.ts
├── lib/
│   └── utils.ts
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
- **Sistema de Autenticación** - Login seguro con rutas protegidas
- **Gestión de Sesión** - Persistencia de sesión con Zustand

## 🔐 Seguridad

- Rutas protegidas con autenticación
- Validación de datos con Zod
- Tipado estático con TypeScript
- Sanitización de inputs
- Manejo de errores centralizado
- Niveles de acceso por usuario

## 📝 Notas de Desarrollo

- Todos los componentes están tipados con TypeScript
- Los formularios usan React Hook Form para mejor rendimiento
- El estado global se maneja con Zustand (ligero y simple)
- Las tablas complejas usan MUI DataGrid como solicitado
- Los componentes UI base son de shadcn/ui
- Sistema de autenticación implementado con rutas protegidas
- Preparado para i18n (internacionalización) si se requiere

## 🤝 Contribución

Este es un sistema empresarial completo. Para agregar nuevas funcionalidades:

1. Agregar tipos en `src/types/index.ts`
2. Crear servicios API en `src/services/api.ts`
3. Implementar componentes en `src/pages/`
4. Actualizar rutas en `src/App.tsx`
5. Agregar permisos según nivel de acceso si es necesario

## 📄 Licencia

Proyecto privado - Todos los derechos reservados
