"""
Script de migración para crear la tabla de intereses
"""
from app import app
from models import db, Interes

def migrate():
    with app.app_context():
        try:
            # Crear la tabla si no existe
            db.create_all()
            
            # Verificar si ya hay datos
            count = Interes.query.count()
            if count == 0:
                # Agregar algunos intereses por defecto
                intereses_default = [
                    Interes(porcentaje=3.0, descripcion="3%", activo=True),
                    Interes(porcentaje=5.0, descripcion="5%", activo=True),
                    Interes(porcentaje=10.0, descripcion="10%", activo=True),
                ]
                for interes in intereses_default:
                    db.session.add(interes)
                db.session.commit()
                print(f"✓ Tabla 'intereses' creada y datos iniciales agregados")
            else:
                print(f"✓ Tabla 'intereses' ya existe con {count} registros")
        except Exception as e:
            db.session.rollback()
            print(f"✗ Error al crear tabla 'intereses': {e}")
            raise

if __name__ == "__main__":
    migrate()

