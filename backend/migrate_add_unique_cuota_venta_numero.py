"""
Script de migración para agregar restricción única a cuotas (venta_id, numero_cuota)
y limpiar duplicados existentes
Ejecutar con: python migrate_add_unique_cuota_venta_numero.py
"""
import os
import sys
from sqlalchemy import text

# Agregar el directorio actual al path para importar módulos
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import create_app
from models import db, Cuota

def migrate():
    """Agrega restricción única y limpia duplicados"""
    app = create_app()
    
    with app.app_context():
        try:
            print("="*50)
            print("Migración: Agregar restricción única a cuotas")
            print("="*50)
            print()
            
            # 1. Identificar y eliminar duplicados
            print("1. Identificando cuotas duplicadas...")
            with db.engine.begin() as conn:
                # Buscar duplicados: venta_id + numero_cuota
                result = conn.execute(text("""
                    SELECT venta_id, numero_cuota, COUNT(*) as count, GROUP_CONCAT(id) as ids
                    FROM cuotas
                    GROUP BY venta_id, numero_cuota
                    HAVING COUNT(*) > 1
                """))
                
                duplicados = result.fetchall()
                
                if duplicados:
                    print(f"   Encontrados {len(duplicados)} grupos de cuotas duplicadas")
                    
                    for row in duplicados:
                        venta_id, numero_cuota, count, ids_str = row
                        ids = [int(id_str) for id_str in ids_str.split(',')]
                        
                        # Mantener solo la primera (menor id), eliminar las demás
                        ids_a_eliminar = sorted(ids)[1:]
                        
                        print(f"   - Venta {venta_id}, Cuota {numero_cuota}: {count} duplicados")
                        print(f"     Manteniendo ID {ids[0]}, eliminando IDs: {ids_a_eliminar}")
                        
                        for id_eliminar in ids_a_eliminar:
                            conn.execute(text("DELETE FROM cuotas WHERE id = :id"), {"id": id_eliminar})
                    
                    print("   ✓ Duplicados eliminados")
                else:
                    print("   ✓ No se encontraron duplicados")
            
            # 2. Verificar si la restricción única ya existe
            print("\n2. Verificando restricción única...")
            inspector = db.inspect(db.engine)
            
            # Obtener índices únicos existentes
            try:
                indexes = inspector.get_indexes('cuotas')
                unique_exists = any(
                    idx.get('unique', False) and 
                    set(idx.get('column_names', [])) == {'venta_id', 'numero_cuota'}
                    for idx in indexes
                )
                
                if unique_exists:
                    print("   ✓ La restricción única ya existe")
                else:
                    print("   Agregando restricción única...")
                    with db.engine.begin() as conn:
                        # SQLite no soporta ADD CONSTRAINT directamente, usar CREATE UNIQUE INDEX
                        try:
                            conn.execute(text("""
                                CREATE UNIQUE INDEX IF NOT EXISTS uq_cuota_venta_numero 
                                ON cuotas(venta_id, numero_cuota)
                            """))
                            print("   ✓ Restricción única agregada")
                        except Exception as e:
                            print(f"   ⚠ Error al crear índice único: {e}")
                            print("   Intentando método alternativo...")
                            # Intentar eliminar índice si existe y recrearlo
                            try:
                                conn.execute(text("DROP INDEX IF EXISTS uq_cuota_venta_numero"))
                                conn.execute(text("""
                                    CREATE UNIQUE INDEX uq_cuota_venta_numero 
                                    ON cuotas(venta_id, numero_cuota)
                                """))
                                print("   ✓ Restricción única agregada (método alternativo)")
                            except Exception as e2:
                                print(f"   ✗ Error al crear índice único: {e2}")
                                return False
            except Exception as e:
                print(f"   ⚠ Error al verificar índices: {e}")
                print("   Continuando de todas formas...")
            
            print("\n" + "="*50)
            print("✓ Migración completada exitosamente!")
            print("="*50)
            
            return True
            
        except Exception as e:
            print(f"\n✗ Error durante la migración: {e}")
            import traceback
            traceback.print_exc()
            return False

if __name__ == '__main__':
    success = migrate()
    
    if success:
        print("\n✓ La migración se completó correctamente")
        sys.exit(0)
    else:
        print("\n✗ La migración falló")
        sys.exit(1)

