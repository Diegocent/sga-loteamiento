import sqlite3
import os

DB_PATH = 'db.sqlite'

def migrate():
    if not os.path.exists(DB_PATH):
        print(f"Database {DB_PATH} not found.")
        return

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        # 1. Add cedula column to usuarios if it doesn't exist
        print("Checking 'usuarios' table for 'cedula' column...")
        cursor.execute("PRAGMA table_info(usuarios)")
        columns = [info[1] for info in cursor.fetchall()]
        
        if 'cedula' not in columns:
            print("Adding 'cedula' column to 'usuarios' table...")
            cursor.execute("ALTER TABLE usuarios ADD COLUMN cedula TEXT")
            print("Column 'cedula' added.")
        else:
            print("Column 'cedula' already exists.")

        # 2. Create unique index for usuarios(cedula)
        print("Creating unique index for usuarios(cedula)...")
        try:
            cursor.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_cedula ON usuarios(cedula)")
            print("Index created.")
        except Exception as e:
            print(f"Error creating index on usuarios: {e}")

        # 3. Create unique index for lotes(manzana_id, numero)
        # Note: We can't easily add a named constraint via ALTER TABLE, but a unique index achieves the same enforcement.
        print("Creating unique index for lotes(manzana_id, numero)...")
        try:
            cursor.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_lotes_manzana_numero ON lotes(manzana_id, numero)")
            print("Index created.")
        except Exception as e:
            print(f"Error creating index on lotes: {e}")

        conn.commit()
        print("Migration completed successfully.")

    except Exception as e:
        print(f"Migration failed: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == '__main__':
    migrate()
