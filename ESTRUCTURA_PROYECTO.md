# Estructura del Proyecto SGA - Sistema de Gestión de Loteamiento

## Organización General

El proyecto está dividido en **Frontend** y **Backend** completamente separados para mantener una arquitectura clara y escalable.

### 📁 Frontend (React + TypeScript + Vite)
\`\`\`
frontend/src/
├── components/
│   ├── ui/                 # Componentes shadcn/ui
│   ├── layout/             # Componentes de layout
│   └── ProtectedRoute.tsx  # Protección de rutas autenticadas
├── pages/
│   ├── catalogos/          # Gestión de maestros
│   ├── cobranzas/          # Tesorería y cobranzas
│   ├── configuracion/      # Parámetros del sistema
│   ├── reportes/           # Generación de reportes
│   ├── tesoreria/          # Cierre de caja
│   ├── ventas/             # Registro de ventas
│   ├── Dashboard.tsx       # Panel principal
│   └── Login.tsx           # Autenticación
├── services/
│   └── api.ts              # Comunicación con backend
├── store/
│   ├── authStore.ts        # Autenticación (Zustand)
│   └── cierreCajaStore.ts  # Estado de cierres
├── lib/
│   ├── pdfGenerator.ts     # Generación de PDFs
│   ├── mockData.ts         # Datos de prueba
│   └── utils.ts            # Utilidades
├── types/
│   └── index.ts            # Tipos TypeScript
└── App.tsx                 # Componente raíz con rutas
\`\`\`

### 🐍 Backend (Python + Flask + SQLite)
\`\`\`
backend/
├── routes/
│   ├── auth.py             # Endpoints de autenticación
│   ├── catalogos.py        # Gestión de catálogos
│   ├── ventas.py           # Registro de ventas
│   ├── cobranzas.py        # Cobranzas y pagos
│   ├── reportes.py         # Generación de reportes
│   └── cierre_caja.py      # Cierre de caja
├── models.py               # Modelos SQLAlchemy
├── auth.py                 # JWT y autenticación
├── config.py               # Configuración
├── app.py                  # Aplicación Flask
├── requirements.txt        # Dependencias Python
└── database.db             # SQLite persistente
\`\`\`

## 🔄 Flujo de Datos

\`\`\`
┌─────────────┐      HTTP       ┌─────────────┐      SQL      ┌──────────────┐
│   Frontend  │ ───────────────>│   Backend   │ ───────────> │  SQLite DB   │
│ (Vite+React)│<─ Respuesta JSON│   (Flask)   │<─────────────│   (Datos)    │
└─────────────┘                 └─────────────┘              └──────────────┘
\`\`\`

## 📦 Módulos Principales

### 1. **Gestión Comercial** (`/ventas`)
- ✅ Registro de ventas con 3 pestañas
- ✅ Cálculo automático de cuotas e intereses
- ✅ Generación de contratos en PDF
- ✅ Impresión de recibos

### 2. **Tesorería y Cobranzas** (`/cobranzas`)
- ✅ Identificación rápida (Fracción-Manzana-Lote)
- ✅ Consulta de vencimientos
- ✅ Selección múltiple de cuotas
- ✅ Cálculo automático de totales
- ✅ Impresión de facturas y estados de cuenta

### 3. **Catálogos Centralizados** (`/catalogos`)
- ✅ Fracciones (con superficie y propietarios)
- ✅ Lotes (con precios y linderos)
- ✅ Clientes (datos personales y contacto)
- ✅ Vendedores (gestión de fuerza de venta)
- ✅ Planes de Comisión (configuración)
- ✅ Usuarios (control de permisos)

**Patrón de cada tab:** Listado → Ver/Editar/Eliminar → Agregar (formulario)

### 4. **Cierre de Caja** (`/tesoreria`)
- ✅ Registro automático de fecha/hora
- ✅ Numeración incremental de planillas
- ✅ Exclusión de cobranzas posteriores
- ✅ Impresión de planilla para depósito bancario

### 5. **Reportes** (`/reportes`)
- ✅ Estado de Cuenta (cliente específico)
- ✅ Clientes en Reclamo (vencidos)
- ✅ Comisión de Vendedores
- ✅ Registro de Lotes por Cliente

### 6. **Configuración** (`/configuracion`)
- ✅ Deducciones legales
- ✅ Tasas de IVA (5% o 10%)
- ✅ Numeración de documentos
- ✅ Backup automático
- ✅ Gestión de países

## 🔐 Sistema de Permisos

**4 Niveles de Acceso:**
1. **Administrador** - Acceso completo
2. **Supervisor** - Gestión y supervisión
3. **Operador** - Operaciones diarias
4. **Consulta** - Solo lectura

## 📡 Endpoints del Backend

### Autenticación
- `POST /api/auth/login` - Login
- `POST /api/auth/logout` - Logout
- `POST /api/auth/refresh` - Refresh token

### Catálogos
- `GET /api/fracciones` - Listar fracciones
- `POST /api/fracciones` - Crear fracción
- `PUT /api/fracciones/<id>` - Actualizar
- `DELETE /api/fracciones/<id>` - Eliminar
- *(Mismo patrón para clientes, vendedores, usuarios, lotes, comisiones)*

### Ventas
- `POST /api/ventas` - Registrar venta
- `GET /api/ventas/<id>` - Obtener venta

### Cobranzas
- `POST /api/cobranzas` - Registrar cobro
- `GET /api/cobranzas/pendientes/<lote_id>` - Cuotas pendientes

### Cierre de Caja
- `POST /api/cierre-caja` - Ejecutar cierre
- `GET /api/cierre-caja/ultimo` - Último cierre realizado

### Reportes
- `GET /api/reportes/estado-cuenta` - Generar reporte

## 🚀 Preparación para Electron

El proyecto está listo para convertirse en aplicación de escritorio:

\`\`\`bash
# Instalación futura de Electron
npm install -D electron electron-builder

# Scripts adicionales
"electron-dev": "concurrently \"npm run dev\" \"wait-on http://localhost:3000 && electron .\"",
"electron-build": "npm run build && electron-builder"
\`\`\`

**Ventajas de esta estructura:**
- Backend independiente (funciona con cualquier frontend)
- Frontend modular (fácil de mantener)
- Compatible con Electron/web/mobile
- Separación clara de responsabilidades

## 🔧 Variables de Entorno

**Frontend (.env)**
\`\`\`
VITE_API_URL=http://localhost:5000
VITE_API_TIMEOUT=30000
\`\`\`

**Backend (.env)**
\`\`\`
FLASK_ENV=development
DATABASE_URL=sqlite:///database.db
JWT_SECRET=tu-clave-secreta-aqui
JWT_EXPIRATION=86400
\`\`\`

## 📝 Ejecución del Proyecto

### Desarrollo Local

**Terminal 1 - Backend:**
\`\`\`bash
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
python app.py
# Backend corriendo en http://localhost:5000
\`\`\`

**Terminal 2 - Frontend:**
\`\`\`bash
cd frontend
npm install
npm run dev
# Frontend corriendo en http://localhost:3000
\`\`\`

### Credenciales de Prueba
- **Usuario:** admin
- **Contraseña:** admin123

## 🏗️ Tecnologías

| Capa | Tecnología |
|------|-----------|
| **Frontend** | React 18, TypeScript, Vite, TailwindCSS, shadcn/ui, Material-UI DataGrid, Zustand |
| **Backend** | Python 3.8+, Flask, SQLAlchemy, SQLite, JWT |
| **PDFs** | jsPDF + jsPDF-AutoTable |
| **Desktop** | Electron (preparado) |

## 📚 Documentación Adicional

- `BACKEND_README.md` - Documentación completa del backend
- `INSTALACION_COMPLETA.txt` - Guía de instalación paso a paso
- `GUIA_INSTALACION_BACKEND.md` - Instalación específica del backend
