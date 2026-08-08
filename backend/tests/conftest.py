from flask import Flask
from flask_jwt_extended import JWTManager, create_access_token

from models import Usuario, db, bcrypt
from routes.auth import auth_bp
from routes.configuracion import configuracion_bp
from routes.catalogos import catalogos_bp
from routes.cobranzas import cobranzas_bp
from routes.cierre_caja import cierre_caja_bp
from routes.dashboard import dashboard_bp
from routes.reportes import reportes_bp
from routes.ventas import ventas_bp


def create_test_app():
    app = Flask(__name__)
    app.config["TESTING"] = True
    app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///:memory:"
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["JWT_SECRET_KEY"] = "test-secret-key"
    db.init_app(app)
    bcrypt.init_app(app)
    JWTManager(app)
    app.register_blueprint(auth_bp)
    app.register_blueprint(catalogos_bp)
    app.register_blueprint(configuracion_bp)
    app.register_blueprint(ventas_bp)
    app.register_blueprint(cobranzas_bp)
    app.register_blueprint(cierre_caja_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(reportes_bp)
    return app


import pytest


@pytest.fixture()
def app():
    app = create_test_app()
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def auth_headers(app):
    with app.app_context():
        user = Usuario(
            usuario="tester",
            nombre="Tester",
            cedula="1234567",
            nivel_acceso=1,
            activo=True,
        )
        user.set_password("secreto123")
        db.session.add(user)
        db.session.commit()
        token = create_access_token(identity=str(user.id))
    return {"Authorization": f"Bearer {token}"}
