# SERINMSA - Sistema de Gestión de Loteamiento (SGA)
# Backend REST API

## Requisitos de Sistema

- Python 3.6+ (compatible con Windows 7)
- SQLite 3 (incluido con Python)
- pip (gestor de paquetes)

## Instalación en Windows 7

1. **Descargar Python 3.6 o 3.7** (versiones más recientes con Windows 7)
   - Descargar desde: https://www.python.org/downloads/windows/
   - Durante la instalación, marcar "Add Python to PATH"

2. **Crear carpeta del proyecto**
   \`\`\`
   mkdir serinmsa-backend
   cd serinmsa-backend
   \`\`\`

3. **Crear entorno virtual**
   \`\`\`
   python -m venv venv
   venv\Scripts\activate
   \`\`\`

4. **Instalar dependencias**
   \`\`\`
   pip install -r requirements.txt
   \`\`\`

5. **Ejecutar la aplicación**
   \`\`\`
   python app.py
   \`\`\`
   
   La aplicación estará disponible en: http://localhost:5000

## Estructura del Proyecto

\`\`\`
serinmsa-backend/
├── app.py                    # Archivo principal
├── requirements.txt          # Dependencias
├── config.py                 # Configuración
├── models.py                 # Modelos de BD
├── auth.py                   # Autenticación
├── db.sqlite                 # Base de datos (se crea automáticamente)
└── routes/
    ├── auth.py              # Endpoints de autenticación
    ├── ventas.py            # Endpoints de gestión comercial
    ├── cobranzas.py         # Endpoints de tesorería
    ├── catalogos.py         # Endpoints de catálogos
    ├── reportes.py          # Endpoints de reportes
    └── cierre_caja.py       # Endpoints de cierre de caja
\`\`\`

## Variables de Entorno (.env)

Crear archivo `.env` en la raíz del proyecto:

\`\`\`
FLASK_ENV=development
FLASK_DEBUG=True
DATABASE_URL=sqlite:///db.sqlite
JWT_SECRET_KEY=tu_clave_secreta_aqui_cambia_esto
JWT_EXPIRATION_HOURS=24
\`\`\`

## API Documentation

### Autenticación

**POST /api/auth/login**
- Inicia sesión de usuario
- Body: `{ "usuario": "admin", "password": "admin123" }`
- Returns: `{ "token": "jwt_token", "usuario": {...} }`

**POST /api/auth/logout**
- Cierra sesión

**GET /api/auth/me**
- Obtiene datos del usuario actual

### Gestión Comercial - Ventas

**POST /api/ventas**
- Crea nueva venta
- Requiere: token JWT

**GET /api/ventas**
- Lista todas las ventas

**GET /api/ventas/<id>**
- Obtiene detalles de una venta

**PUT /api/ventas/<id>**
- Actualiza venta existente

**DELETE /api/ventas/<id>**
- Elimina venta

### Tesorería - Cobranzas

**POST /api/cobranzas**
- Registra nuevo cobro
- Requiere: token JWT

**GET /api/cobranzas**
- Lista cobranzas

**GET /api/cobranzas/cuotas-vencidas**
- Obtiene cuotas vencidas por lote

**GET /api/cobranzas/cliente/<cliente_id>/cuotas**
- Obtiene todas las cuotas pendientes de un cliente

**POST /api/cobranzas/registrar-multiple**
- Registra múltiples cuotas en una operación

### Catálogos

**GET /api/catalogos/fracciones**
- Lista todas las fracciones

**POST /api/catalogos/fracciones**
- Crea nueva fracción

**PUT /api/catalogos/fracciones/<id>**
- Actualiza fracción

**DELETE /api/catalogos/fracciones/<id>**
- Elimina fracción

(Similar para lotes, clientes, vendedores, tipos_comision, usuarios)

### Reportes

**GET /api/reportes/estado-cuenta**
- Genera reporte de estado de cuenta

**GET /api/reportes/clientes-atrasados**
- Lista clientes con cuotas vencidas

**GET /api/reportes/comision-vendedores**
- Reporte de comisiones por vendedor

**GET /api/reportes/planilla-caja**
- Planilla de caja del día

### Cierre de Caja

**POST /api/cierre-caja**
- Ejecuta cierre de caja (solo Admin)

**GET /api/cierre-caja/ultimo**
- Obtiene último cierre realizado

**GET /api/cierre-caja/planilla/<numero_planilla>**
- Obtiene planilla específica para imprimir

## Características de Seguridad

- Autenticación JWT con expiración
- Control de permisos por nivel de usuario
- Hash de contraseñas con bcrypt
- Validación de entrada en todos los endpoints
- CORS habilitado para el frontend React

## Base de Datos

La aplicación utiliza SQLite por compatibilidad con Windows 7. Se crea automáticamente en la primera ejecución.

## Troubleshooting

**"ModuleNotFoundError: No module named 'flask'"**
- Solución: Asegurate de activar el entorno virtual: `venv\Scripts\activate`

**"Address already in use"**
- Solución: Cambiar puerto en app.py o cerrar otra instancia

**Problemas de permisos en Windows 7**
- Ejecutar CMD como Administrador

## Conectar Frontend React

En el frontend, actualizar URL base en `src/services/api.ts`:

\`\`\`typescript
const API_BASE_URL = 'http://localhost:5000/api';
\`\`\`

## Credenciales de Prueba

- Usuario: `admin` / Contraseña: `admin123`
- Usuario: `usuario` / Contraseña: `usuario123`
