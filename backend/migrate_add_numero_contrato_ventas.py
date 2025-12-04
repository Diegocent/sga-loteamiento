"""
Script de migración para agregar el campo numero_contrato a la tabla ventas
"""
import os
import sys
from sqlalchemy import text, inspect
from app import create_app
from models import db

def migrate():
    app = create_app()
    with app.app_context():
        try:
            inspector = inspect(db.engine)
            columns = [col['name'] for col in inspector.get_columns('ventas')]
            
            with db.engine.begin() as conn:
                if 'numero_contrato' not in columns:
                    print("Agregando columna 'numero_contrato' a la tabla 'ventas'...")
                    conn.execute(text("ALTER TABLE ventas ADD COLUMN numero_contrato VARCHAR(100)"))
                    print("Columna 'numero_contrato' agregada exitosamente.")
                else:
                    print("La columna 'numero_contrato' ya existe.")
            
            print("\n✔ Migración completada exitosamente.")
            return True
        except Exception as e:
            print(f"\n✗ Error durante la migración: {e}")
            db.session.rollback()
            return False

if __name__ == '__main__':
    success = migrate()
    sys.exit(0 if success else 1)

