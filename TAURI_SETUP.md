# Configuración de Tauri

Este proyecto está configurado para usar Tauri como framework de aplicación de escritorio.

## Requisitos Previos

1. **Rust**: Instalar Rust desde https://rustup.rs/
   ```bash
   # Verificar instalación
   rustc --version
   cargo --version
   ```

2. **Dependencias del Sistema**:
   - **Windows**: Instalar Microsoft Visual C++ Build Tools
   - **macOS**: Instalar Xcode Command Line Tools
   - **Linux**: Instalar dependencias según tu distribución

## Instalación

1. Instalar dependencias del frontend:
   ```bash
   cd frontend
   npm install
   ```

2. Instalar dependencias de Rust (se hará automáticamente al compilar):
   ```bash
   cd src-tauri
   cargo build
   ```

## Desarrollo

Para ejecutar la aplicación en modo desarrollo:

```bash
cd frontend
npm run tauri:dev
```

Esto iniciará:
- El servidor de desarrollo de Vite (frontend)
- La aplicación Tauri
- El backend Flask debe iniciarse manualmente en otra terminal

## Construcción

Para generar el instalador:

```bash
cd frontend
npm run tauri:build
```

El instalador se generará en:
- **Windows**: `src-tauri/target/release/bundle/msi/`
- **macOS**: `src-tauri/target/release/bundle/dmg/`
- **Linux**: `src-tauri/target/release/bundle/`

## Configuración del Backend

El backend Flask debe ejecutarse por separado. En producción, se puede integrar como proceso hijo de Tauri.

## Notas

- La aplicación usa `http://localhost:5000` como URL del backend por defecto
- Los iconos deben estar en `src-tauri/icons/`
- La configuración principal está en `src-tauri/tauri.conf.json`

