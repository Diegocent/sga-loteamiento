// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

mod commands;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_http::init())
        .invoke_handler(tauri::generate_handler![
            commands::get_backend_status,
            commands::start_backend,
            commands::stop_backend,
            commands::get_estado_tarea_backup_windows,
            commands::editar_tarea_backup_windows
        ])
        .setup(|app| {
            // Configurar ventana
            if let Some(_window) = app.get_webview_window("main") {
                // Ventana configurada
            }
            
            // Iniciar el servidor Flask backend automáticamente
            let app_handle = app.handle().clone();
            std::thread::spawn(move || {
                // Esperar un poco para que la aplicación se inicialice completamente
                std::thread::sleep(std::time::Duration::from_secs(1));
                
                // Escribir mensaje inicial en el log
                if let Ok(resource_dir) = app_handle.path().resource_dir() {
                    let log_file = resource_dir.join("backend_startup.log");
                    let init_msg = "========================================\n\
                        INICIANDO SISTEMA\n\
                        ========================================\n\
                        Revisando requisitos para iniciar el sistema...\n\
                        Verificando instalacion de Python...\n\
                        ========================================\n\n";
                    let _ = std::fs::write(&log_file, init_msg);
                }
                
                // Intentar iniciar el backend
                match commands::start_backend(app_handle.clone()) {
                    Ok(msg) => {
                        eprintln!("✓ {}", msg);
                        // También escribir en un log visible
                        if let Ok(resource_dir) = app_handle.path().resource_dir() {
                            let _ = std::fs::write(
                                resource_dir.join("tauri_startup.log"),
                                format!("OK: Backend iniciado: {}\n", msg)
                            );
                        }
                    }
                    Err(e) => {
                        eprintln!("ERROR: Error al iniciar backend: {}", e);
                        eprintln!("El backend debe iniciarse manualmente");
                        // Escribir error en log
                        if let Ok(resource_dir) = app_handle.path().resource_dir() {
                            let _ = std::fs::write(
                                resource_dir.join("tauri_startup.log"),
                                format!("ERROR: Error al iniciar backend: {}\n", e)
                            );
                        }
                        
                        // Si el error es sobre Python, el mensaje detallado ya está en el log
                        // El usuario verá el error cuando intente iniciar sesión
                        // (el backend no estará disponible y mostrará un error de conexión)
                    }
                }
            });
            
            Ok(())
        })
        .on_window_event(|window, event| {
            // Detener el backend SOLO cuando se cierra la ventana principal (main)
            // NO detener cuando se cierran ventanas secundarias como las de PDF
            if let tauri::WindowEvent::CloseRequested { .. } = event {
                // Verificar que sea la ventana principal
                if window.label() == "main" {
                    let _ = commands::stop_backend();
                }
                // Si es otra ventana (como pdf-preview-* o contrato-preview-*), no hacer nada
                // Esto permite que las ventanas de PDF se cierren sin afectar el backend
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
