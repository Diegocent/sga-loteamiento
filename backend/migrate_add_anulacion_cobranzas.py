"""
Script de migración para agregar campos de anulación a la tabla cobranzas
Ejecutar con: python migrate_add_anulacion_cobranzas.py
"""
import os
import sys
from sqlalchemy import text

# Agregar el directorio actual al path para importar módulos
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from models import db

def migrate():
    """Agrega los campos de anulación a la tabla cobranzas"""
    app = create_app()
    
    with app.app_context():
        try:
            # Verificar si las columnas ya existen
            inspector = db.inspect(db.engine)
            columns = [col['name'] for col in inspector.get_columns('cobranzas')]
            
            print("Verificando columnas existentes...")
            print(f"Columnas actuales: {', '.join(columns)}")
            
            # Agregar columnas si no existen
            with db.engine.begin() as conn:  # begin() maneja el commit automáticamente
                if 'anulado' not in columns:
                    print("\nAgregando columna 'anulado'...")
                    conn.execute(text("ALTER TABLE cobranzas ADD COLUMN anulado BOOLEAN DEFAULT 0"))
                    print("✓ Columna 'anulado' agregada")
                else:
                    print("✓ Columna 'anulado' ya existe")
                
                if 'fecha_anulacion' not in columns:
                    print("\nAgregando columna 'fecha_anulacion'...")
                    conn.execute(text("ALTER TABLE cobranzas ADD COLUMN fecha_anulacion DATETIME"))
                    print("✓ Columna 'fecha_anulacion' agregada")
                else:
                    print("✓ Columna 'fecha_anulacion' ya existe")
                
                if 'usuario_anula_id' not in columns:
                    print("\nAgregando columna 'usuario_anula_id'...")
                    conn.execute(text("ALTER TABLE cobranzas ADD COLUMN usuario_anula_id INTEGER"))
                    print("✓ Columna 'usuario_anula_id' agregada")
                    
                    # Agregar foreign key si es posible (SQLite tiene limitaciones)
                    try:
                        print("\nIntentando agregar foreign key...")
                        # SQLite no soporta ADD CONSTRAINT en ALTER TABLE, pero podemos crear un índice
                        # La foreign key se manejará a nivel de aplicación
                        print("⚠ SQLite no soporta agregar foreign keys con ALTER TABLE")
                        print("  La relación se manejará a nivel de aplicación (SQLAlchemy)")
                    except Exception as e:
                        print(f"⚠ No se pudo agregar foreign key: {e}")
                        print("  La relación se manejará a nivel de aplicación (SQLAlchemy)")
                else:
                    print("✓ Columna 'usuario_anula_id' ya existe")
            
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
    print("Migración: Agregar campos de anulación a cobranzas")
    print("="*50)
    print()
    
    success = migrate()
    
    if success:
        print("\n✓ La migración se completó correctamente")
        sys.exit(0)
    else:
        print("\n✗ La migración falló")
        sys.exit(1)

