"""
Migración para crear la tabla de cobradores
Ejecutar: python migrate_add_cobradores_table.py
"""

from app import create_app
from models import db, Cobrador
from datetime import datetime

def migrate():
    app = create_app()
    with app.app_context():
        try:
            # Verificar si la tabla ya existe
            inspector = db.inspect(db.engine)
            if 'cobradores' in inspector.get_table_names():
                print("La tabla 'cobradores' ya existe. Saltando creación de tabla.")
            else:
                # Crear la tabla
                db.create_all()
                print("✓ Tabla 'cobradores' creada exitosamente")
            
            # Crear cobrador "Oficina" por defecto si no existe
            oficina = Cobrador.query.filter_by(nombre="Oficina").first()
            if not oficina:
                oficina = Cobrador(
                    codigo="0",
                    nombre="Oficina",
                    cedula="",
                    direccion="",
                    telefono="",
                    iniciales="OF",
                    activo=True,
                    fecha_creacion=datetime.utcnow()
                )
                db.session.add(oficina)
                db.session.commit()
                print("✓ Cobrador 'Oficina' creado por defecto")
            else:
                print("✓ Cobrador 'Oficina' ya existe")
                
        except Exception as e:
            print(f"✗ Error durante la migración: {str(e)}")
            import traceback
            traceback.print_exc()
            db.session.rollback()
            raise

if __name__ == '__main__':
    migrate()
    print("\nMigración completada.")
