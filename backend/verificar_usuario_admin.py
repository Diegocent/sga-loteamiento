#!/usr/bin/env python3
"""
Script para verificar y crear el usuario admin si no existe
Útil para diagnosticar problemas de autenticación
"""
import os
import sys

# Agregar el directorio actual al path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from models import db, Usuario, bcrypt

def verificar_usuario_admin():
    """Verifica y crea el usuario admin si no existe"""
    app = create_app()
    
    with app.app_context():
        print("="*60)
        print("VERIFICACIÓN DE USUARIO ADMIN")
        print("="*60)
        print()
        
        # Verificar conexión a la base de datos
        try:
            db.engine.connect()
            print("✓ Conexión a la base de datos: OK")
        except Exception as e:
            print(f"✗ Error al conectar a la base de datos: {e}")
            return False
        
        # Verificar si las tablas existen
        try:
            inspector = db.inspect(db.engine)
            tables = inspector.get_table_names()
            if 'usuarios' in tables:
                print("✓ Tabla 'usuarios' existe")
            else:
                print("✗ Tabla 'usuarios' NO existe")
                print("  Creando tablas...")
                db.create_all()
                print("✓ Tablas creadas")
        except Exception as e:
            print(f"✗ Error al verificar tablas: {e}")
            return False
        
        # Buscar usuario admin
        admin = Usuario.query.filter_by(usuario='admin').first()
        
        if admin:
            print(f"✓ Usuario 'admin' encontrado")
            print(f"  ID: {admin.id}")
            print(f"  Nombre: {admin.nombre}")
            print(f"  Activo: {admin.activo}")
            print(f"  Nivel acceso: {admin.nivel_acceso}")
            print(f"  Password hash: {admin.password_hash[:50]}...")
            
            # Verificar contraseña
            if admin.verify_password('admin123'):
                print("✓ Verificación de contraseña 'admin123': OK")
            else:
                print("✗ Verificación de contraseña 'admin123': FALLO")
                print("  Recreando contraseña...")
                admin.set_password('admin123')
                db.session.commit()
                print("✓ Contraseña actualizada")
                
                # Verificar nuevamente
                if admin.verify_password('admin123'):
                    print("✓ Verificación de contraseña después de actualizar: OK")
                else:
                    print("✗ Error: La contraseña aún no funciona después de actualizar")
                    return False
        else:
            print("✗ Usuario 'admin' NO encontrado")
            print("  Creando usuario 'admin'...")
            
            try:
                admin = Usuario(
                    usuario='admin',
                    nombre='Administrador',
                    iniciales='ADM',
                    nivel_acceso=1,
                    activo=True
                )
                admin.set_password('admin123')
                
                db.session.add(admin)
                db.session.commit()
                
                print("✓ Usuario 'admin' creado exitosamente")
                print("  Usuario: admin")
                print("  Contraseña: admin123")
                
                # Verificar la contraseña inmediatamente
                admin_refreshed = Usuario.query.filter_by(usuario='admin').first()
                if admin_refreshed and admin_refreshed.verify_password('admin123'):
                    print("✓ Verificación de contraseña inmediata: OK")
                else:
                    print("✗ Error: La contraseña no funciona después de crear")
                    return False
                    
            except Exception as e:
                print(f"✗ Error al crear usuario: {e}")
                import traceback
                traceback.print_exc()
                return False
        
        # Listar todos los usuarios
        print()
        print("="*60)
        print("LISTADO DE USUARIOS")
        print("="*60)
        usuarios = Usuario.query.all()
        if usuarios:
            for u in usuarios:
                print(f"  - {u.usuario} ({u.nombre}) - Activo: {u.activo}")
        else:
            print("  No hay usuarios en la base de datos")
        
        print()
        print("="*60)
        print("✓ VERIFICACIÓN COMPLETADA")
        print("="*60)
        return True

if __name__ == '__main__':
    success = verificar_usuario_admin()
    sys.exit(0 if success else 1)

