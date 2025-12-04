#!/usr/bin/env python3
"""
Script para ejecutar el backend Flask
Diseñado para ser ejecutado desde Tauri
"""
import os
import sys

# Asegurar que el directorio del backend esté en el path
backend_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, backend_dir)

# Cambiar al directorio del backend
os.chdir(backend_dir)

# Importar y ejecutar la aplicación
from app import create_app, app

if __name__ == '__main__':
    # Crear la aplicación
    flask_app = create_app()
    
    # Configurar para producción (sin debug)
    flask_app.config['DEBUG'] = False
    flask_app.config['TESTING'] = False
    
    # Ejecutar en modo producción
    print("Iniciando SERINMSA Backend...")
    print(f"Directorio: {backend_dir}")
    print(f"Base de datos: {flask_app.config.get('SQLALCHEMY_DATABASE_URI', 'N/A')}")
    print("Servidor: http://localhost:5000")
    
    # Ejecutar sin debug para mejor rendimiento
    flask_app.run(host='127.0.0.1', port=5000, debug=False, use_reloader=False)

