"""
Ejecuta todas las migraciones de esquema (columnas faltantes).
Útil después de actualizar el código o en una base de datos que no tiene
todas las columnas que esperan los modelos.

Uso (desde la carpeta backend):
  python run_all_schema_migrations.py
"""
import sys
import os

basedir = os.path.abspath(os.path.dirname(__file__))
sys.path.insert(0, basedir)

def main():
    from migrate_fracciones_columns import migrate as migrate_fracciones
    from migrate_ventas_columns import migrate as migrate_ventas
    from migrate_cobranzas_columns import migrate as migrate_cobranzas
    from migrate_cobranzas_cuota_id_nullable import migrate as migrate_cobranzas_cuota_id

    print("=== Migración fracciones ===")
    migrate_fracciones()
    print("\n=== Migración ventas ===")
    migrate_ventas()
    print("\n=== Migración cobranzas ===")
    migrate_cobranzas()
    print("\n=== Migración cobranzas (cuota_id nullable) ===")
    migrate_cobranzas_cuota_id()
    print("\nTodas las migraciones finalizadas.")

if __name__ == "__main__":
    main()
