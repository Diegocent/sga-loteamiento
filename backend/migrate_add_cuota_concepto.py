"""
Agrega columna concepto a cuotas (pago adelantado / notas). Idempotente.
"""
from sqlalchemy import text

from app import app
from models import db


def migrate():
    with app.app_context():
        uri = (app.config.get("SQLALCHEMY_DATABASE_URI") or "").lower()
        try:
            if "sqlite" in uri:
                rows = db.session.execute(text("PRAGMA table_info(cuotas)")).fetchall()
                cols = {r[1] for r in rows}
                if "concepto" in cols:
                    print("[OK] columna cuotas.concepto ya existe")
                    return
                db.session.execute(text("ALTER TABLE cuotas ADD COLUMN concepto VARCHAR(255)"))
                db.session.commit()
                print("[OK] columna cuotas.concepto agregada (SQLite)")
                return
            # PostgreSQL u otros: intentar una vez; si ya existe, ignorar
            db.session.execute(text("ALTER TABLE cuotas ADD COLUMN concepto VARCHAR(255)"))
            db.session.commit()
            print("[OK] columna cuotas.concepto agregada")
        except Exception as e:
            db.session.rollback()
            err = str(e).lower()
            if "already exists" in err or "duplicate" in err or "column \"concepto\" of relation \"cuotas\" already exists" in err:
                print("[OK] columna cuotas.concepto ya existe")
                return
            print(f"[ERROR] migracion cuotas.concepto: {e}")
            raise


if __name__ == "__main__":
    migrate()
