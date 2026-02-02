"""
Script de migración para agregar campos descuento_monto, anticipo y refuerzo a la tabla ventas
Ejecutar con: python migrate_add_descuento_anticipo_refuerzo_ventas.py
"""
import os
import sys
from sqlalchemy import text

# Agregar el directorio actual al path para importar módulos
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from models import db

def migrate():
    """Agrega los campos descuento_monto, anticipo y refuerzo a la tabla ventas"""
    app = create_app()
    
    with app.app_context():
        try:
            # Verificar si las columnas ya existen
            inspector = db.inspect(db.engine)
            columns = [col['name'] for col in inspector.get_columns('ventas')]
            
            print("Verificando columnas existentes...")
            print(f"Columnas actuales: {', '.join(columns)}")
            
            # Agregar columnas si no existen
            with db.engine.begin() as conn:  # begin() maneja el commit automáticamente
                if 'descuento_monto' not in columns:
                    print("\nAgregando columna 'descuento_monto'...")
                    conn.execute(text("ALTER TABLE ventas ADD COLUMN descuento_monto REAL DEFAULT 0"))
                    print("✓ Columna 'descuento_monto' agregada")
                else:
                    print("✓ Columna 'descuento_monto' ya existe")
                
                if 'anticipo' not in columns:
                    print("\nAgregando columna 'anticipo'...")
                    conn.execute(text("ALTER TABLE ventas ADD COLUMN anticipo REAL DEFAULT 0"))
                    print("✓ Columna 'anticipo' agregada")
                else:
                    print("✓ Columna 'anticipo' ya existe")
                
                if 'refuerzo' not in columns:
                    print("\nAgregando columna 'refuerzo'...")
                    conn.execute(text("ALTER TABLE ventas ADD COLUMN refuerzo REAL DEFAULT 0"))
                    print("✓ Columna 'refuerzo' agregada")
                else:
                    print("✓ Columna 'refuerzo' ya existe")
            
            print("\n" + "="*50)
            print("✓ Migración completada exitosamente!")
            print("="*50)
            
        except Exception as e:
            print(f"\n✗ Error durante la migración: {e}")
            import traceback
            traceback.print_exc()
            return False
    
    return True

if __name__ == '__main__':
    print("="*50)
    print("Migración: Agregar campos descuento_monto, anticipo y refuerzo a ventas")
    print("="*50)
    print()
    
    success = migrate()
    
    if success:
        print("\n✓ La migración se completó correctamente")
        sys.exit(0)
    else:
        print("\n✗ La migración falló")
        sys.exit(1)






