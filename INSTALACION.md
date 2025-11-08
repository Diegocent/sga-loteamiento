# Guía de Instalación - Sistema SGA

## Requisitos Previos

- Node.js 18+ instalado
- npm o yarn
- Git (opcional)

## Pasos de Instalación

### 1. Instalar Dependencias

\`\`\`bash
npm install
\`\`\`

O si prefieres yarn:

\`\`\`bash
yarn install
\`\`\`

### 2. Configurar Variables de Entorno

Copia el archivo de ejemplo:

\`\`\`bash
cp .env.example .env
\`\`\`

Edita `.env` y configura la URL de tu API backend:

\`\`\`env
VITE_API_URL=http://localhost:3000/api
VITE_ENV=development
\`\`\`

### 3. Iniciar el Servidor de Desarrollo

\`\`\`bash
npm run dev
\`\`\`

El sistema estará disponible en: `http://localhost:5173`

### 4. Acceder al Sistema

Usa las credenciales de prueba:
- **Usuario**: `admin`
- **Contraseña**: `admin123`

### 5. Compilar para Producción

\`\`\`bash
npm run build
\`\`\`

Los archivos compilados estarán en la carpeta `dist/`

### 6. Vista Previa de Producción

\`\`\`bash
npm run preview
\`\`\`

## Verificación de la Instalación

Si todo está correcto, deberías ver:

1. La pantalla de login al cargar el sistema
2. Puedes iniciar sesión con las credenciales de prueba
3. El sidebar de navegación es visible después del login
4. Puedes navegar entre los diferentes módulos
5. Los formularios se renderizan correctamente
6. Las tablas MUI DataGrid funcionan correctamente

## Solución de Problemas

### Error: "Cannot find module"

\`\`\`bash
rm -rf node_modules package-lock.json
npm install
\`\`\`

### Error de TypeScript

\`\`\`bash
npm run build
\`\`\`

Revisa los errores de tipo en la consola.

### Puerto 5173 en uso

Edita `vite.config.ts` y cambia el puerto:

\`\`\`ts
export default defineConfig({
  server: {
    port: 3000 // Cambia al puerto que prefieras
  },
  // ... resto de la configuración
})
\`\`\`

### Problemas con el Login

Si no puedes iniciar sesión:
1. Verifica que estés usando las credenciales correctas: `admin` / `admin123`
2. Abre la consola del navegador para ver errores
3. Verifica que el store de Zustand esté funcionando correctamente

### Problemas con las Tablas MUI

Si las tablas no se muestran correctamente:
1. Verifica que `@mui/x-data-grid` esté instalado
2. Revisa la consola para errores de MUI
3. Asegúrate de que los datos mock estén correctamente definidos

## Estructura de Carpetas

\`\`\`
sga-loteamiento/
├── public/              # Archivos estáticos
├── src/
│   ├── components/      # Componentes reutilizables
│   │   ├── layout/     # Layout principal
│   │   ├── ui/         # Componentes UI (shadcn)
│   │   └── ProtectedRoute.tsx
│   ├── pages/          # Páginas/vistas principales
│   │   ├── Login.tsx   # Pantalla de login
│   │   └── ...
│   ├── services/       # Servicios API
│   ├── store/          # Estado global (Zustand)
│   │   └── authStore.ts
│   ├── types/          # Tipos TypeScript
│   ├── lib/            # Utilidades
│   ├── App.tsx         # Componente raíz con rutas
│   └── main.tsx        # Punto de entrada
├── index.html          # HTML base
├── package.json        # Dependencias
├── vite.config.ts      # Configuración Vite
└── tailwind.config.js  # Configuración Tailwind
\`\`\`

## Características Implementadas

### ✅ Sistema de Autenticación
- Pantalla de login funcional
- Rutas protegidas
- Persistencia de sesión
- Logout desde el menú de usuario

### ✅ Gestión de Usuarios
- CRUD completo de usuarios
- Niveles de acceso (1-4)
- Gestión de contraseñas
- Estado activo/inactivo

### ✅ Módulos Principales
- Dashboard
- Gestión Comercial (Ventas)
- Tesorería y Cobranzas
- Catálogos (Fracciones, Lotes, Clientes, Vendedores, Comisiones, Usuarios)
- Reportes
- Configuración

## Próximos Pasos

1. **Conectar con Backend**: Implementa los endpoints en tu API según la documentación en README.md
2. **Personalizar Autenticación**: Conecta el login con tu API real
3. **Agregar Validaciones**: Implementa validaciones específicas de negocio
4. **Personalización**: Ajusta colores y estilos en `src/index.css`
5. **Testing**: Agrega tests con Vitest si lo requieres
6. **Permisos**: Implementa lógica de permisos según nivel de acceso

## Soporte

Para problemas o dudas, revisa:
- README.md - Documentación completa
- package.json - Lista de dependencias
- vite.config.ts - Configuración del proyecto
- src/store/authStore.ts - Lógica de autenticación

## Notas Importantes

- El sistema usa **Vite**, NO Next.js
- Las credenciales de prueba son solo para desarrollo
- Todos los datos son mock, debes conectar con tu API real
- El sistema está completamente tipado con TypeScript
- Las tablas usan MUI DataGrid como solicitado
