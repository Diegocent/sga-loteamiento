# Instalación y Generación del Instalador con Tauri

## Requisitos Previos

### 1. Instalar Rust

Tauri requiere Rust para compilar la aplicación. Sigue estos pasos:

**Windows:**
1. Descarga e instala Rust desde: https://rustup.rs/
2. Ejecuta el instalador y sigue las instrucciones
3. Reinicia tu terminal después de la instalación
4. Verifica la instalación:
   ```bash
   rustc --version
   cargo --version
   ```

**Nota:** En Windows, también necesitarás:
- Microsoft Visual C++ Build Tools (se instala automáticamente con Visual Studio Build Tools)
- O instala Visual Studio Community con las herramientas de C++

### 2. Verificar Node.js y npm

Asegúrate de tener Node.js instalado:
```bash
node --version
npm --version
```

## Configuración del Icono

El icono `loteamiento_icono.ico` ya está configurado en:
- `frontend/src-tauri/icons/icon.ico`
- `frontend/src-tauri/icons/32x32.png`
- `frontend/src-tauri/icons/128x128.png`
- `frontend/src-tauri/icons/128x128@2x.png`
- `frontend/src-tauri/icons/icon.icns`

## Generar el Instalador

Una vez que Rust esté instalado:

1. **Navegar al directorio del frontend:**
   ```bash
   cd frontend
   ```

2. **Instalar dependencias (si no están instaladas):**
   ```bash
   npm install
   ```

3. **Generar el instalador:**
   ```bash
   npm run tauri build
   ```

Este comando:
- Compilará el frontend (React + Vite)
- Compilará el backend Rust de Tauri
- Generará el instalador para tu plataforma

## Ubicación del Instalador

Después de la compilación exitosa, encontrarás el instalador en:

- **Windows:** `frontend/src-tauri/target/release/bundle/msi/sga-loteamiento_1.0.0_x64_en-US.msi`
- **macOS:** `frontend/src-tauri/target/release/bundle/dmg/`
- **Linux:** `frontend/src-tauri/target/release/bundle/`

## Desarrollo

Para ejecutar la aplicación en modo desarrollo:

```bash
cd frontend
npm run tauri dev
```

Esto iniciará:
- El servidor de desarrollo de Vite (frontend en http://localhost:3000)
- La aplicación Tauri
- **Nota:** El backend Flask debe iniciarse manualmente en otra terminal

## Solución de Problemas

### Error: "program not found" (cargo)
- **Solución:** Instala Rust desde https://rustup.rs/

### Error: "Microsoft Visual C++ Build Tools"
- **Solución:** Instala Visual Studio Build Tools o Visual Studio Community

### Error: "failed to run command"
- **Solución:** Asegúrate de que Rust esté en el PATH. Reinicia la terminal después de instalar Rust.

### Los iconos no se generan correctamente
- **Solución:** Los iconos están copiados como ICO. Tauri los convertirá automáticamente durante el build. Si necesitas PNG reales, puedes usar herramientas como ImageMagick o convertir el ICO a PNG manualmente.

## Notas Importantes

1. **Primera compilación:** La primera vez que ejecutes `tauri build`, puede tardar varios minutos mientras descarga y compila todas las dependencias de Rust.

2. **Backend Flask:** El backend Flask debe ejecutarse por separado. En producción, puedes integrarlo como proceso hijo de Tauri o como servicio separado.

3. **Base de datos:** La base de datos SQLite se ubicará en la carpeta de recursos de la aplicación cuando se ejecute desde Tauri.

4. **URL del backend:** La aplicación está configurada para usar `http://localhost:5000` como URL del backend por defecto.

