import sqlite3
import os

# Path to the database
db_path = os.path.join(os.path.dirname(__file__), 'db.sqlite')

def add_column():
    if not os.path.exists(db_path):
        print(f"Database not found at {db_path}")
        return

    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    try:
        # Check if column exists
        cursor.execute("PRAGMA table_info(clientes)")
        columns = [info[1] for info in cursor.fetchall()]
        
        if 'ciudad' not in columns:
            print("Adding 'ciudad' column to 'clientes' table...")
            cursor.execute("ALTER TABLE clientes ADD COLUMN ciudad VARCHAR(100)")
            conn.commit()
            print("Column added successfully.")
        else:
            print("'ciudad' column already exists.")
            
    except Exception as e:
        print(f"Error: {e}")
    finally:
        conn.close()

if __name__ == "__main__":
    add_column()
