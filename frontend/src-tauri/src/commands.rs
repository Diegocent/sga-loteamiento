use serde::{Deserialize, Serialize};
use tauri::{command, Manager};
use std::collections::HashSet;
use std::process::{Command, Child};
use std::sync::Mutex;

// Constante para ocultar ventana de consola en Windows
#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

/// Crea un Command con la bandera CREATE_NO_WINDOW para ocultar la consola en Windows
#[cfg(windows)]
fn create_hidden_command(program: &str) -> Command {
    use std::os::windows::process::CommandExt;
    let mut cmd = Command::new(program);
    cmd.creation_flags(CREATE_NO_WINDOW);
    cmd
}

#[cfg(not(windows))]
fn create_hidden_command(program: &str) -> Command {
    Command::new(program)
}

// Almacenar el proceso del backend
static BACKEND_PROCESS: Mutex<Option<Child>> = Mutex::new(None);

/// En Windows + build dev: cierra procesos que escuchan en el puerto 5000.
/// Si quedó un Flask antiguo (otra carpeta o sesión previa), el front pegaba a ese servidor
/// y la API no coincidía con `backend/routes/catalogos.py` del proyecto.
#[cfg(windows)]
fn kill_listeners_on_port_5000_dev() {
    if !cfg!(debug_assertions) {
        return;
    }
    let Ok(output) = Command::new("cmd").args(["/C", "netstat -ano"]).output() else {
        eprintln!("[SGA dev] No se pudo ejecutar netstat para revisar el puerto 5000");
        return;
    };
    let text = String::from_utf8_lossy(&output.stdout);
    let mut pids: HashSet<u32> = HashSet::new();
    for line in text.lines() {
        let ul = line.to_uppercase();
        if !ul.contains("LISTENING") && !ul.contains("ESCUCHANDO") {
            continue;
        }
        let parts: Vec<&str> = line.split_whitespace().collect();
        let on_5000 = parts.iter().any(|col| {
            col.rsplit_once(':')
                .and_then(|(_, p)| p.parse::<u16>().ok())
                .map(|port| port == 5000)
                .unwrap_or(false)
        });
        if !on_5000 {
            continue;
        }
        if let Some(pid_str) = parts.last() {
            if let Ok(pid) = pid_str.parse::<u32>() {
                if pid > 0 {
                    pids.insert(pid);
                }
            }
        }
    }
    for pid in &pids {
        eprintln!(
            "[SGA dev] Puerto 5000 ocupado por PID {} — se cierra para arrancar el backend de este proyecto (suele ser otro python.exe / Flask)",
            pid
        );
        let _ = Command::new("taskkill")
            .args(["/PID", &pid.to_string(), "/F"])
            .output();
    }
    if !pids.is_empty() {
        std::thread::sleep(std::time::Duration::from_millis(600));
    }
}

#[cfg(not(windows))]
fn kill_listeners_on_port_5000_dev() {}

#[derive(Debug, Serialize, Deserialize)]
pub struct BackendStatus {
    pub running: bool,
    pub port: Option<u16>,
}

#[command]
pub fn get_backend_status() -> BackendStatus {
    let process = BACKEND_PROCESS.lock().unwrap();
    BackendStatus {
        running: process.is_some(),
        port: Some(5000),
    }
}

#[command]
pub fn start_backend(app_handle: tauri::AppHandle) -> Result<String, String> {
    let mut process_guard = BACKEND_PROCESS.lock().unwrap();
    
    // Si ya hay un proceso corriendo, no iniciar otro
    if process_guard.is_some() {
        return Ok("Backend ya está corriendo".to_string());
    }

    kill_listeners_on_port_5000_dev();

    // Obtener la ruta del recurso (backend)
    let resource_dir = app_handle
        .path()
        .resource_dir()
        .map_err(|e| format!("Error obteniendo directorio de recursos: {}", e))?;

    // En desarrollo, buscar el backend en la estructura del proyecto
    // En producción, estará en los recursos de la aplicación
    let backend_path = if cfg!(debug_assertions) {
        // Modo desarrollo: buscar en la estructura del proyecto
        // El resource_dir en desarrollo apunta a target/debug (o similar)
        // Necesitamos subir hasta la raíz del proyecto
        
        eprintln!("[DEBUG] resource_dir: {}", resource_dir.display());
        
        // Estrategia: Desde resource_dir (target/debug), subir hasta la raíz
        let mut path = resource_dir.clone();
        
        // Subir desde target/debug hasta target
        if path.file_name().and_then(|n| n.to_str()) == Some("debug") || 
           path.file_name().and_then(|n| n.to_str()) == Some("release") {
            path.pop();
            eprintln!("[DEBUG] Después de pop (debug/release): {}", path.display());
        }
        
        // Subir desde target hasta src-tauri
        if path.file_name().and_then(|n| n.to_str()) == Some("target") {
            path.pop();
            eprintln!("[DEBUG] Después de pop (target): {}", path.display());
        }
        
        // Ahora deberíamos estar en src-tauri, subir a frontend
        path.pop();
        eprintln!("[DEBUG] Después de pop (src-tauri): {}", path.display());
        
        // Ahora estamos en frontend, subir a la raíz del proyecto
        path.pop();
        eprintln!("[DEBUG] Después de pop (frontend): {}", path.display());
        
        // Ahora estamos en la raíz (sga-loteamiento), ir a backend
        path.push("backend");
        eprintln!("[DEBUG] Ruta final del backend: {}", path.display());
        eprintln!("[DEBUG] ¿Existe el backend?: {}", path.exists());
        
        path
    } else {
        // Modo producción: backend puede estar en diferentes ubicaciones
        // Crear log para diagnóstico
        let log_path = resource_dir.join("backend_search.log");
        let mut log_content = format!("=== Búsqueda de Backend ===\nResource dir: {}\n\n", resource_dir.display());
        
        // Tauri empaqueta los recursos con _up_ para rutas relativas con ../
        // Intentar varias rutas posibles en orden de prioridad
        let possible_paths = vec![
            resource_dir.join("_up_").join("_up_").join("backend_dist"), // Ruta para instalador (nueva)
            resource_dir.join("_up_").join("backend_dist"),             // Ruta alternativa (nueva)
            resource_dir.join("backend_dist"),                          // Ruta directa (nueva)
            resource_dir.join("_up_").join("_up_").join("backend"), // Compatibilidad
            resource_dir.join("_up_").join("backend"),             // Compatibilidad
            resource_dir.join("backend"),                          // Compatibilidad
        ];
        
        // Buscar la primera ruta que exista y tenga los archivos necesarios
        let mut found_path = None;
        for path in &possible_paths {
            let exists = path.exists();
            let is_dir = path.is_dir();
            let has_run = path.join("run_backend.py").exists();
            let has_app = path.join("app.py").exists();
            
            log_content.push_str(&format!(
                "Probando: {}\n  exists={}, is_dir={}, run_backend.py={}, app.py={}\n",
                path.display(), exists, is_dir, has_run, has_app
            ));
            
            if exists && is_dir && (has_run || has_app) {
                found_path = Some(path.clone());
                log_content.push_str(&format!("  ✓ ENCONTRADO!\n"));
                break;
            }
        }
        
        // Si no encontramos en las rutas estándar, buscar recursivamente
        let result_path = found_path.unwrap_or_else(|| {
            log_content.push_str("\nBuscando recursivamente...\n");
            
            // Función para buscar recursivamente en un directorio
            fn find_backend_recursive(dir: &std::path::Path, depth: u32, log: &mut String) -> Option<std::path::PathBuf> {
                if depth > 5 { return None; } // Limitar profundidad
                
                if let Ok(entries) = std::fs::read_dir(dir) {
                    for entry in entries.flatten() {
                        let path = entry.path();
                        if path.is_dir() {
                            let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
                            
                            // Si es backend_dist o backend, verificar contenido
                            if name == "backend_dist" || name == "backend" {
                                if path.join("run_backend.py").exists() || path.join("app.py").exists() {
                                    log.push_str(&format!("  ✓ Encontrado recursivo: {}\n", path.display()));
                                    return Some(path);
                                }
                            }
                            
                            // Buscar en subdirectorios
                            if let Some(found) = find_backend_recursive(&path, depth + 1, log) {
                                return Some(found);
                            }
                        }
                    }
                }
                None
            }
            
            if let Some(found) = find_backend_recursive(&resource_dir, 0, &mut log_content) {
                return found;
            }
            
            // También buscar desde el directorio de instalación (padre de resource_dir)
            if let Some(parent) = resource_dir.parent() {
                log_content.push_str(&format!("\nBuscando desde parent: {}\n", parent.display()));
                if let Some(found) = find_backend_recursive(parent, 0, &mut log_content) {
                    return found;
                }
            }
            
            log_content.push_str("\n✗ No se encontró ninguna carpeta backend válida\n");
            
            // Listar contenido de resource_dir para diagnóstico
            log_content.push_str(&format!("\nContenido de resource_dir ({}):\n", resource_dir.display()));
            if let Ok(entries) = std::fs::read_dir(&resource_dir) {
                for entry in entries.flatten() {
                    log_content.push_str(&format!("  - {}\n", entry.path().display()));
                }
            }
            
            // Último recurso: usar la primera ruta posible
            possible_paths[0].clone()
        });
        
        // Guardar log de búsqueda
        let _ = std::fs::write(&log_path, &log_content);
        
        result_path
    };

    // Verificar que el directorio del backend existe
    if !backend_path.exists() {
        return Err(format!(
            "El directorio del backend no existe: {}\n\
            Directorio de recursos: {}",
            backend_path.display(),
            resource_dir.display()
        ));
    }
    
    // Buscar el script de ejecución del backend
    let run_script = backend_path.join("run_backend.py");
    let app_py = backend_path.join("app.py");
    
    // Usar run_backend.py si existe, sino usar app.py
    let script_path = if run_script.exists() {
        run_script
    } else if app_py.exists() {
        app_py
    } else {
        // Listar archivos en el directorio para debugging
        let mut files_list = String::new();
        if let Ok(entries) = std::fs::read_dir(&backend_path) {
            for entry in entries {
                if let Ok(entry) = entry {
                    files_list.push_str(&format!("  - {}\n", entry.file_name().to_string_lossy()));
                }
            }
        }
        
        return Err(format!(
            "No se encontró app.py ni run_backend.py en: {}\n\
            Archivos encontrados en el directorio:\n{}",
            backend_path.display(),
            if files_list.is_empty() {
                "  (directorio vacío o no accesible)".to_string()
            } else {
                files_list
            }
        ));
    };

    // Detectar Python - buscar en múltiples ubicaciones
    // Construir lista de rutas de Python a buscar
    let mut python_paths = vec![
        "python".to_string(),
        "python3".to_string(),
        "py".to_string(),
    ];
    
    if cfg!(windows) {
        // Buscar en ubicaciones comunes de Windows
        let common_paths = vec![
            // Priorizar Python 3.8 para compatibilidad con Windows 8
            r"C:\Python38\python.exe",
            r"C:\Python39\python.exe",
            r"C:\Python310\python.exe",
            r"C:\Python311\python.exe",
            // Priorizar Python 3.8 para compatibilidad con Windows 8
            r"C:\Program Files\Python38\python.exe",
            r"C:\Program Files\Python39\python.exe",
            r"C:\Program Files\Python310\python.exe",
            r"C:\Program Files\Python311\python.exe",
            // Priorizar Python 3.8 para compatibilidad con Windows 8
            r"C:\Program Files (x86)\Python38\python.exe",
            r"C:\Program Files (x86)\Python39\python.exe",
            r"C:\Program Files (x86)\Python310\python.exe",
            r"C:\Program Files (x86)\Python311\python.exe",
        ];
        
        python_paths.extend(common_paths.into_iter().map(|s| s.to_string()));
        
        // Buscar en AppData (instalación de usuario)
        if let Ok(appdata) = std::env::var("LOCALAPPDATA") {
            // Priorizar Python 3.8 para compatibilidad con Windows 8
            let appdata_paths = vec![
                format!(r"{}\Programs\Python\Python38\python.exe", appdata),
                format!(r"{}\Programs\Python\Python39\python.exe", appdata),
                format!(r"{}\Programs\Python\Python310\python.exe", appdata),
                format!(r"{}\Programs\Python\Python311\python.exe", appdata),
            ];
            python_paths.extend(appdata_paths);
        }
        
        // Buscar en AppData\Roaming también
        if let Ok(appdata_roaming) = std::env::var("APPDATA") {
            // Priorizar Python 3.8 para compatibilidad con Windows 8
            let roaming_paths = vec![
                format!(r"{}\Python\Python38\python.exe", appdata_roaming),
                format!(r"{}\Python\Python39\python.exe", appdata_roaming),
                format!(r"{}\Python\Python310\python.exe", appdata_roaming),
                format!(r"{}\Python\Python311\python.exe", appdata_roaming),
            ];
            python_paths.extend(roaming_paths);
        }
    }
    
    // Intentar encontrar Python en el sistema
    let mut python_cmd = None;
    let mut python_version = String::new();
    
    for python_path in &python_paths {
        let check = {
            // Usar create_hidden_command para ocultar la ventana de consola
            create_hidden_command(python_path)
                .arg("--version")
                .output()
        };
        
        match check {
            Ok(output) if output.status.success() => {
                if let Ok(version_str) = String::from_utf8(output.stdout) {
                    python_cmd = Some(python_path.clone());
                    python_version = version_str.trim().to_string();
                    break;
                }
            }
            _ => continue,
        }
    }
    
    let python_cmd = match python_cmd {
        Some(cmd) => cmd,
        None => {
            // Python no encontrado - intentar instalar automáticamente
            if cfg!(windows) {
                // Crear archivo de log para mostrar el progreso
                let log_file_path = resource_dir.join("backend_startup.log");
                let status_msg = "========================================\n\
                    REVISANDO REQUISITOS DEL SISTEMA\n\
                    ========================================\n\
                    Python no encontrado en el sistema.\n\
                    Verificando instalador incluido...\n\
                    ========================================\n\n";
                let _ = std::fs::write(&log_file_path, status_msg);
                
                // PRIORIDAD 1: Buscar el instalador de Python incluido en el bundle
                // Buscar tanto Python 3.8 (Windows 8 compatible) como 3.12 (Windows 10+)
                let python_installer_paths = vec![
                    resource_dir.join("python-3.8.10-amd64.exe"),  // Windows 8 compatible
                    resource_dir.join("python-3.12.0-amd64.exe"),  // Windows 10+ compatible
                    resource_dir.join("_up_").join("python-3.8.10-amd64.exe"),
                    resource_dir.join("_up_").join("python-3.12.0-amd64.exe"),
                    resource_dir.join("_up_").join("_up_").join("python-3.8.10-amd64.exe"),
                    resource_dir.join("_up_").join("_up_").join("python-3.12.0-amd64.exe"),
                ];
                
                for installer_path in python_installer_paths {
                    if installer_path.exists() {
                        // Escribir mensaje de inicio de instalación
                        let install_msg = format!(
                            "Instalador de Python encontrado: {}\n\
                            Iniciando instalacion automatica...\n\
                            NOTA: Se puede solicitar permiso de administrador.\n\
                            Por favor, acepte si aparece el dialogo de UAC.\n\
                            Esto puede tardar 1-2 minutos...\n\n",
                            installer_path.display()
                        );
                        let _ = std::fs::OpenOptions::new()
                            .create(true)
                            .append(true)
                            .open(&log_file_path)
                            .and_then(|mut f| {
                                use std::io::Write;
                                f.write_all(install_msg.as_bytes())
                            });
                        
                        // Ejecutar el instalador de Python en modo silencioso
                        // /quiet = instalación completamente silenciosa
                        // PrependPath=1 = agregar Python al PATH automáticamente
                        // InstallAllUsers=1 = instalar para todos los usuarios
                        let install_result = create_hidden_command(installer_path.to_str().unwrap_or(""))
                            .args(&[
                                "/quiet",
                                "PrependPath=1",
                                "InstallAllUsers=1",
                                "Include_test=0",
                                "Include_doc=0",
                                "Include_pip=1",
                            ])
                            .spawn();
                        
                        if let Ok(mut child) = install_result {
                            // Esperar a que termine la instalación (puede tardar 30-60 segundos)
                            let mut installed = false;
                            let mut progress_count = 0;
                            
                            for i in 0..90 {
                                // Verificar cada segundo si Python ya está disponible
                                std::thread::sleep(std::time::Duration::from_secs(1));
                                progress_count += 1;
                                
                                // Actualizar progreso cada 10 segundos
                                if progress_count % 10 == 0 {
                                    let progress_msg = format!(
                                        "Instalacion en progreso... ({} segundos)\n",
                                        progress_count
                                    );
                                    let _ = std::fs::OpenOptions::new()
                                        .create(true)
                                        .append(true)
                                        .open(&log_file_path)
                                        .and_then(|mut f| {
                                            use std::io::Write;
                                            f.write_all(progress_msg.as_bytes())
                                        });
                                }
                                
                                // Verificar si Python ya está disponible
                                let python_check = create_hidden_command("python")
                                    .arg("--version")
                                    .output();
                                
                                if let Ok(output) = python_check {
                                    if output.status.success() {
                                        if let Ok(version_str) = String::from_utf8(output.stdout) {
                                            // Python instalado exitosamente
                                            let _ = child.kill(); // Ya no necesitamos el proceso
                                            let success_msg = format!(
                                                "========================================\n\
                                                INSTALACION COMPLETADA\n\
                                                ========================================\n\
                                                Python instalado exitosamente: {}\n\
                                                La aplicacion se iniciara automaticamente.\n\
                                                ========================================\n\n",
                                                version_str.trim()
                                            );
                                            let _ = std::fs::OpenOptions::new()
                                                .create(true)
                                                .append(true)
                                                .open(&log_file_path)
                                                .and_then(|mut f| {
                                                    use std::io::Write;
                                                    f.write_all(success_msg.as_bytes())
                                                });
                                            
                                            // Esperar un poco más para que Python esté completamente disponible
                                            std::thread::sleep(std::time::Duration::from_secs(2));
                                            
                                            return Ok(format!(
                                                "Python instalado automaticamente: {}\n\
                                                La aplicacion continuara iniciando...",
                                                version_str.trim()
                                            ));
                                        }
                                    }
                                }
                                
                                // Verificar si el proceso terminó
                                if let Ok(Some(_)) = child.try_wait() {
                                    installed = true;
                                    break;
                                }
                            }
                            
                            // Si el proceso aún está corriendo después de 90 segundos, matarlo
                            let _ = child.kill();
                            
                            // Si el proceso terminó, dar un poco más de tiempo y verificar
                            if installed {
                                std::thread::sleep(std::time::Duration::from_secs(5));
                                
                                let python_check = create_hidden_command("python")
                                    .arg("--version")
                                    .output();
                                
                                if let Ok(output) = python_check {
                                    if output.status.success() {
                                        if let Ok(version_str) = String::from_utf8(output.stdout) {
                                            let success_msg = format!(
                                                "========================================\n\
                                                INSTALACION COMPLETADA\n\
                                                ========================================\n\
                                                Python instalado exitosamente: {}\n\
                                                ========================================\n\n",
                                                version_str.trim()
                                            );
                                            let _ = std::fs::OpenOptions::new()
                                                .create(true)
                                                .append(true)
                                                .open(&log_file_path)
                                                .and_then(|mut f| {
                                                    use std::io::Write;
                                                    f.write_all(success_msg.as_bytes())
                                                });
                                            
                                            return Ok(format!(
                                                "Python instalado automaticamente: {}\n\
                                                Por favor reinicia la aplicacion para continuar.",
                                                version_str.trim()
                                            ));
                                        }
                                    }
                                }
                            }
                            
                            // Si no se encontró Python después de la instalación
                            let error_msg = format!(
                                "========================================\n\
                                INSTALACION COMPLETADA PERO PYTHON NO DETECTADO\n\
                                ========================================\n\
                                La instalacion puede haber requerido permisos de administrador\n\
                                o puede ser necesario reiniciar la aplicacion.\n\
                                Por favor, reinicia la aplicacion y verifica nuevamente.\n\
                                ========================================\n\n"
                            );
                            let _ = std::fs::OpenOptions::new()
                                .create(true)
                                .append(true)
                                .open(&log_file_path)
                                .and_then(|mut f| {
                                    use std::io::Write;
                                    f.write_all(error_msg.as_bytes())
                                });
                        } else {
                            // Si no se pudo ejecutar el instalador
                            let error_msg = format!(
                                "========================================\n\
                                ERROR AL EJECUTAR INSTALADOR\n\
                                ========================================\n\
                                No se pudo ejecutar el instalador de Python.\n\
                                Esto puede requerir permisos de administrador.\n\
                                Por favor, ejecuta el instalador manualmente:\n\
                                {}\n\
                                ========================================\n\n",
                                installer_path.display()
                            );
                            let _ = std::fs::OpenOptions::new()
                                .create(true)
                                .append(true)
                                .open(&log_file_path)
                                .and_then(|mut f| {
                                    use std::io::Write;
                                    f.write_all(error_msg.as_bytes())
                                });
                        }
                        break; // Si encontramos el instalador, no intentar otros métodos
                    }
                }
                
                // PRIORIDAD 2: Intentar instalar con winget
                let winget_result = create_hidden_command("winget")
                    .args(&["install", "Python.Python.3.11", "--accept-package-agreements", "--accept-source-agreements", "--silent"])
                    .output();
                
                if let Ok(output) = winget_result {
                    if output.status.success() {
                        std::thread::sleep(std::time::Duration::from_secs(5));
                        
                        let python_check = create_hidden_command("python")
                            .arg("--version")
                            .output();
                        
                        if let Ok(output) = python_check {
                            if output.status.success() {
                                if let Ok(version_str) = String::from_utf8(output.stdout) {
                                    return Ok(format!(
                                        "Python instalado automaticamente: {}\n\
                                        Por favor reinicia la aplicacion para continuar.",
                                        version_str.trim()
                                    ));
                                }
                            }
                        }
                    }
                }
            }
            
            // Si no se pudo instalar automáticamente, mostrar mensaje de error detallado
            let error_msg = format!(
                "Python no encontrado en el sistema.\n\n\
                La aplicacion requiere Python 3.8 o superior para funcionar.\n\n\
                Se intento instalar Python automaticamente pero no fue posible.\n\
                Por favor, revisa el archivo 'backend_startup.log' para mas detalles.\n\n\
                OPCION 1 - Instalacion Manual:\n\
                1. Descarga Python desde: https://www.python.org/downloads/\n\
                2. Durante la instalacion, marca 'Add Python to PATH'\n\
                3. Reinicia la aplicacion\n\n\
                OPCION 2 - Instalacion con winget (Windows 10/11):\n\
                Abre PowerShell como Administrador y ejecuta:\n\
                winget install Python.Python.3.12\n\n\
                Ubicaciones donde se busco Python:\n\
                - PATH del sistema (python, python3, py)\n\
                - C:\\PythonXX\\\n\
                - C:\\Program Files\\PythonXX\\\n\
                - %LOCALAPPDATA%\\Programs\\Python\\\n\
                - %APPDATA%\\Python\\"
            );
            return Err(error_msg);
        }
    };

    // Cambiar al directorio del backend para ejecutar Flask
    // Usar create_hidden_command para ocultar la ventana de consola en Windows
    let mut cmd = create_hidden_command(&python_cmd);
    cmd.arg(script_path.to_str().unwrap())
        .current_dir(&backend_path)
        .env("FLASK_ENV", "production")
        .env("FLASK_DEBUG", "0")
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::piped());

    // Configurar la ruta de la base de datos
    let db_path = if cfg!(debug_assertions) {
        // Modo desarrollo: usar la base de datos en el directorio del backend
        backend_path.join("db.sqlite")
    } else {
        // Modo producción: usar la carpeta de recursos
        resource_dir.join("db.sqlite")
    };
    
    // Asegurar que el directorio de la base de datos existe
    if let Some(db_dir) = db_path.parent() {
        let _ = std::fs::create_dir_all(db_dir);
    }
    
    // Limpiar la ruta de la base de datos (remover prefijo \\?\ si existe)
    let db_path_str = db_path.to_string_lossy().to_string();
    let clean_db_path = if db_path_str.starts_with("\\\\?\\") {
        &db_path_str[4..]
    } else {
        &db_path_str
    };
    
    // Configurar variables de entorno para el backend
    cmd.env("DATABASE_URL", format!("sqlite:///{}", clean_db_path.replace('\\', "/")));
    
    // Limpiar también la ruta del resource_dir para TAURI_APP_RESOURCE_DIR
    if let Some(resource_str) = resource_dir.to_str() {
        let clean_resource = if resource_str.starts_with("\\\\?\\") {
            &resource_str[4..]
        } else {
            resource_str
        };
        cmd.env("TAURI_APP_RESOURCE_DIR", clean_resource);
    }

    // Crear archivo de log para errores de inicio del backend
    let log_file_path = resource_dir.join("backend_startup.log");
    
    // Escribir información de inicio en el log
    let startup_info = format!(
        "========================================\n\
        Backend Startup Log\n\
        ========================================\n\
        Fecha: {}\n\
        Backend path: {}\n\
        Script: {}\n\
        Python: {} ({})\n\
        Database URL: {}\n\
        ========================================\n\n",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_secs(),
        backend_path.display(),
        script_path.display(),
        python_cmd,
        python_version,
        db_path.display()
    );
    let _ = std::fs::write(&log_file_path, startup_info);
    
    // Redirigir stderr y stdout a archivos de log
    let stdout_log = resource_dir.join("backend_stdout.log");
    let stderr_log = resource_dir.join("backend_stderr.log");
    
    let stdout_file = std::fs::File::create(&stdout_log)
        .map_err(|e| format!("Error al crear archivo de log stdout: {}", e))?;
    let stderr_file = std::fs::File::create(&stderr_log)
        .map_err(|e| format!("Error al crear archivo de log stderr: {}", e))?;
    
    cmd.stdout(std::process::Stdio::from(stdout_file));
    cmd.stderr(std::process::Stdio::from(stderr_file));
    
    // Iniciar el proceso en segundo plano
    let child = cmd
        .spawn()
        .map_err(|e| {
            let error_msg = format!("Error al iniciar backend: {}\n", e);
            // Escribir el error en el log de startup
            let _ = std::fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open(&log_file_path)
                .and_then(|mut f| {
                    use std::io::Write;
                    f.write_all(error_msg.as_bytes())
                });
            error_msg.trim().to_string()
        })?;

    *process_guard = Some(child);
    
    // Escribir mensaje de éxito en el log
    let success_msg = format!("✓ Proceso backend iniciado (PID: {})\n", 
        std::process::id()); // Nota: esto es el PID del proceso padre, no del hijo
    let _ = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_file_path)
        .and_then(|mut f| {
            use std::io::Write;
            f.write_all(success_msg.as_bytes())
        });
    
    // Esperar un poco para que el servidor inicie
    std::thread::sleep(std::time::Duration::from_secs(2));
    
    // Verificar que el proceso aún está corriendo
    if let Some(ref mut child_ref) = *process_guard {
        match child_ref.try_wait() {
            Ok(Some(status)) => {
                let error_msg = format!(
                    "✗ Backend terminó inmediatamente con código: {:?}\n\
                    Revisa los logs en:\n\
                    - {}\n\
                    - {}\n",
                    status,
                    stdout_log.display(),
                    stderr_log.display()
                );
                let _ = std::fs::OpenOptions::new()
                    .create(true)
                    .append(true)
                    .open(&log_file_path)
                    .and_then(|mut f| {
                        use std::io::Write;
                        f.write_all(error_msg.as_bytes())
                    });
                return Err(format!("Backend terminó inmediatamente. Revisa los logs en: {}", resource_dir.display()));
            }
            Ok(None) => {
                // Proceso aún corriendo, esto es bueno
                let _ = std::fs::OpenOptions::new()
                    .create(true)
                    .append(true)
                    .open(&log_file_path)
                    .and_then(|mut f| {
                        use std::io::Write;
                        f.write_all("✓ Proceso backend está corriendo\n".as_bytes())
                    });
            }
            Err(e) => {
                let error_msg = format!("Error al verificar proceso: {}\n", e);
                let _ = std::fs::OpenOptions::new()
                    .create(true)
                    .append(true)
                    .open(&log_file_path)
                    .and_then(|mut f| {
                        use std::io::Write;
                        f.write_all(error_msg.as_bytes())
                    });
            }
        }
    }

    Ok("Backend iniciado correctamente".to_string())
}

#[command]
pub fn stop_backend() -> Result<String, String> {
    let mut process_guard = BACKEND_PROCESS.lock().unwrap();
    
    if let Some(mut child) = process_guard.take() {
        child
            .kill()
            .map_err(|e| format!("Error al detener backend: {}", e))?;
        Ok("Backend detenido".to_string())
    } else {
        Ok("Backend no estaba corriendo".to_string())
    }
}

/// Respuesta del estado de la tarea programada de backup (mismo formato que el API del backend)
#[derive(Debug, Serialize, Deserialize)]
pub struct EstadoTareaBackup {
    pub existe: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub nombre: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub estado: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub proxima_ejecucion: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ultima_ejecucion: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub resultado_ultimo: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mensaje: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

/// Consulta si existe la tarea programada SGA-Loteamiento-Backup ejecutando schtasks directamente.
/// Se usa desde el front cuando está en Tauri para no depender del backend (Python).
#[command]
pub fn get_estado_tarea_backup_windows() -> EstadoTareaBackup {
    #[cfg(not(windows))]
    {
        return EstadoTareaBackup {
            existe: false,
            nombre: None,
            estado: None,
            proxima_ejecucion: None,
            ultima_ejecucion: None,
            resultado_ultimo: None,
            mensaje: Some("Solo disponible en Windows".to_string()),
            error: None,
        };
    }

    #[cfg(windows)]
    {
        const TASK_NAME: &str = "SGA-Loteamiento-Backup";
        let names = ["\\SGA-Loteamiento-Backup", TASK_NAME];

        for task_name in names {
            let output = run_schtasks_query(task_name);
            if let Some((stdout, _stderr)) = output {
                if let Some(info) = parse_schtasks_list(&stdout) {
                    return EstadoTareaBackup {
                        existe: true,
                        nombre: Some(TASK_NAME.to_string()),
                        estado: Some(info.estado),
                        proxima_ejecucion: Some(info.proxima),
                        ultima_ejecucion: if info.ultima.is_empty() { None } else { Some(info.ultima) },
                        resultado_ultimo: None,
                        mensaje: None,
                        error: None,
                    };
                }
            }
        }

        EstadoTareaBackup {
            existe: false,
            nombre: None,
            estado: None,
            proxima_ejecucion: None,
            ultima_ejecucion: None,
            resultado_ultimo: None,
            mensaje: Some("Ejecute crear_tarea_backup.bat como Administrador.".to_string()),
            error: None,
        }
    }
}

#[cfg(windows)]
struct SchtasksInfo {
    estado: String,
    proxima: String,
    ultima: String,
}

#[cfg(windows)]
fn run_schtasks_query(task_name: &str) -> Option<(String, String)> {
    use std::process::Stdio;
    let system_root = std::env::var("SystemRoot").unwrap_or_else(|_| "C:\\Windows".to_string());
    let schtasks = format!("{}\\System32\\schtasks.exe", system_root);
    let schtasks_path = std::path::Path::new(&schtasks);
    let exe = if schtasks_path.exists() {
        schtasks.as_str()
    } else {
        "schtasks"
    };

    let output = std::process::Command::new(exe)
        .args(["/query", "/tn", task_name, "/fo", "LIST", "/v"])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .output()
        .ok()?;

    if output.status.success() {
        let stdout = String::from_utf8_lossy(&output.stdout).to_string();
        let stderr = String::from_utf8_lossy(&output.stderr).to_string();
        if !stdout.trim().is_empty() {
            return Some((stdout, stderr));
        }
    }
    None
}

#[cfg(windows)]
fn parse_schtasks_list(stdout: &str) -> Option<SchtasksInfo> {
    let mut estado = "Listo".to_string();
    let mut proxima = String::new();
    let mut ultima = String::new();

    for line in stdout.lines() {
        let line = line.trim();
        let lower = line.to_lowercase();
        if (lower.contains("pr") && lower.contains("ejecuci") && lower.contains("xima"))
            || (lower.contains("next") && lower.contains("run"))
        {
            if let Some((_, v)) = line.split_once(':') {
                proxima = v.trim().to_string();
            }
        } else if (lower.contains("ltim") && lower.contains("ejecuci"))
            || (lower.contains("last") && lower.contains("run"))
        {
            if let Some((_, v)) = line.split_once(':') {
                let v = v.trim();
                if !v.is_empty() && v != "N/D" && v != "N/A" && !lower.contains("nunca") && !lower.contains("never") {
                    ultima = v.to_string();
                }
            }
        } else if lower.contains("estado") || (lower.contains("status") && line.contains(':')) {
            if let Some((_, v)) = line.split_once(':') {
                estado = v.trim().to_string();
            }
        }
    }

    Some(SchtasksInfo { estado, proxima, ultima })
}

#[derive(Debug, Serialize, Deserialize)]
pub struct EditarTareaResult {
    pub mensaje: Option<String>,
    pub error: Option<String>,
}

/// Actualiza la hora y frecuencia de la tarea programada SGA-Loteamiento-Backup (solo Windows).
/// Usa PowerShell Set-ScheduledTask para poder cambiar tanto la hora como la frecuencia (diario/semanal/mensual).
#[command]
pub fn editar_tarea_backup_windows(hora: String, frecuencia: String) -> Result<EditarTareaResult, String> {
    #[cfg(not(windows))]
    {
        let _ = (hora, frecuencia);
        return Err("Solo disponible en Windows".to_string());
    }

    #[cfg(windows)]
    {
        const TASK_NAME: &str = "SGA-Loteamiento-Backup";
        let hora = hora.trim();
        let frecuencia = frecuencia.to_lowercase();

        if hora.is_empty() {
            return Err("Hora no puede estar vacía.".to_string());
        }

        // Escapar para PowerShell: usar comillas simples para la hora (ej. '01:00')
        let hora_esc = hora.replace('\'', "''");
        let trigger_ps = match frecuencia.as_str() {
            "semanal" => format!(
                "New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At '{}'",
                hora_esc
            ),
            "mensual" => format!(
                "New-ScheduledTaskTrigger -Monthly -DaysOfMonth 1 -At '{}'",
                hora_esc
            ),
            _ => format!("New-ScheduledTaskTrigger -Daily -At '{}'", hora_esc),
        };

        let script = format!(
            r#"$trigger = {}; Set-ScheduledTask -TaskName '{}' -Trigger $trigger -ErrorAction Stop"#,
            trigger_ps, TASK_NAME
        );

        let output = std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-ExecutionPolicy", "Bypass",
                "-Command", &script,
            ])
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .output()
            .map_err(|e| format!("Error al ejecutar PowerShell: {}", e))?;

        if output.status.success() {
            return Ok(EditarTareaResult {
                mensaje: Some("Horario y frecuencia de backup actualizados correctamente.".to_string()),
                error: None,
            });
        }

        let stderr = String::from_utf8_lossy(&output.stderr);
        let err_msg = if stderr.contains("Access") || stderr.contains("denied") || stderr.contains("Acceso") || stderr.contains("administrador") {
            "Se requieren permisos de administrador para editar la tarea. Ejecute la aplicación como administrador (clic derecho en el icono → Ejecutar como administrador).".to_string()
        } else {
            format!("Error al actualizar: {}", stderr.trim())
        };
        Err(err_msg)
    }
}
