"""
Script de migración para agregar campo numero_factura a la tabla cobranzas
Ejecutar con: python migrate_add_numero_factura_cobranzas.py
"""
import os
import sys
from sqlalchemy import text

# Agregar el directorio actual al path para importar módulos
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from models import db

def migrate():
    """Agrega el campo numero_factura a la tabla cobranzas"""
    app = create_app()
    
    with app.app_context():
        try:
            # Verificar si la columna ya existe
            inspector = db.inspect(db.engine)
            columns = [col['name'] for col in inspector.get_columns('cobranzas')]
            
            print("Verificando columnas existentes...")
            print(f"Columnas actuales: {', '.join(columns)}")
            
            # Agregar columna si no existe
            with db.engine.begin() as conn:  # begin() maneja el commit automáticamente
                if 'numero_factura' not in columns:
                    print("\nAgregando columna 'numero_factura'...")
                    conn.execute(text("ALTER TABLE cobranzas ADD COLUMN numero_factura VARCHAR(100)"))
                    print("✓ Columna 'numero_factura' agregada")
                    
                    # Crear índice único si es posible
                    try:
                        print("\nIntentando crear índice único...")
                        conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS idx_cobranzas_numero_factura ON cobranzas(numero_factura) WHERE numero_factura IS NOT NULL"))
                        print("✓ Índice único creado (solo para valores no nulos)")
                    except Exception as e:
                        print(f"⚠ No se pudo crear índice único: {e}")
                        print("  Se manejará la unicidad a nivel de aplicación")
                else:
                    print("✓ Columna 'numero_factura' ya existe")
            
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
    print("Migración: Agregar campo numero_factura a cobranzas")
    print("="*50)
    print()
    
    success = migrate()
    
    if success:
        print("\n✓ La migración se completó correctamente")
        sys.exit(0)
    else:
        print("\n✗ La migración falló")
        sys.exit(1)

