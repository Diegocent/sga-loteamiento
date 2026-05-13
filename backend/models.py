from flask_sqlalchemy import SQLAlchemy
from flask_bcrypt import Bcrypt
from datetime import datetime

db = SQLAlchemy()
bcrypt = Bcrypt()

# MÓDULO DE AUTENTICACIÓN

class Usuario(db.Model):
    __tablename__ = 'usuarios'
    
    id = db.Column(db.Integer, primary_key=True)
    usuario = db.Column(db.String(50), unique=True, nullable=False)
    nombre = db.Column(db.String(100), nullable=False)
    cedula = db.Column(db.String(20), unique=True)
    iniciales = db.Column(db.String(10))
    password_hash = db.Column(db.String(255), nullable=False)
    nivel_acceso = db.Column(db.Integer, default=4)  # 1=Admin, 2=Supervisor, 3=Operador, 4=Consulta
    activo = db.Column(db.Boolean, default=True)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    def set_password(self, password):
        """Establece la contraseña hasheada. Usa bcrypt o fallback a werkzeug si falla."""
        try:
            # Intentar con Flask-Bcrypt
            self.password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
        except Exception as e:
            # Fallback a werkzeug.security si bcrypt falla
            print(f"[Usuario.set_password] bcrypt falló, usando werkzeug: {e}")
            from werkzeug.security import generate_password_hash
            self.password_hash = generate_password_hash(password, method='pbkdf2:sha256')
    
    def verify_password(self, password):
        """Verifica la contraseña. Compatible con bcrypt y werkzeug hashes."""
        try:
            # Intentar verificar con bcrypt primero
            return bcrypt.check_password_hash(self.password_hash, password)
        except Exception:
            # Fallback a werkzeug si el hash no es de bcrypt
            from werkzeug.security import check_password_hash
            return check_password_hash(self.password_hash, password)
    
    def to_dict(self):
        return {
            'id': self.id,
            'usuario': self.usuario,
            'nombre': self.nombre,
            'cedula': self.cedula,
            'nivel_acceso': self.nivel_acceso,
            'activo': self.activo,
            'iniciales': self.iniciales,
            'codigo': getattr(self, 'codigo', None)
        }

# MÓDULO DE CATÁLOGOS

class Fraccion(db.Model):
    __tablename__ = 'fracciones'
    
    id = db.Column(db.Integer, primary_key=True)
    numero = db.Column(db.String(50), unique=True, nullable=False)
    nombre = db.Column(db.String(100), nullable=False)
    distrito = db.Column(db.String(100))
    departamento = db.Column(db.String(100))
    numero_finca = db.Column(db.String(50))
    numero_padron = db.Column(db.String(50))
    cantidad_manzanas = db.Column(db.Integer)
    cantidad_lotes = db.Column(db.Integer)
    superficie_lotes = db.Column(db.Float)
    superficie_calles = db.Column(db.Float)
    superficie_plaza = db.Column(db.Float)
    resolucion_municipal = db.Column(db.String(100))
    fecha_resolucion = db.Column(db.Date)
    propietarios = db.Column(db.String(255))
    comision_administracion = db.Column(db.Float)  # Compatibilidad: se usa si no están definidos los específicos
    comision_administracion_cuotas = db.Column(db.Float)  # % comisión por administración cuando se cobra a cuotas
    comision_administracion_contado = db.Column(db.Float)  # % comisión por administración cuando se cobra al contado
    comision_venta = db.Column(db.Float)
    cuotas_comision = db.Column(db.String(100))
    notas = db.Column(db.Text)
    activo = db.Column(db.Boolean, default=True)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    manzanas = db.relationship('Manzana', backref='fraccion', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        sl = getattr(self, 'superficie_lotes', None) or 0
        sc = getattr(self, 'superficie_calles', None) or 0
        sp = getattr(self, 'superficie_plaza', None) or 0
        fr = getattr(self, 'fecha_resolucion', None)
        if fr is not None and hasattr(fr, 'isoformat'):
            fr = fr.isoformat()
        return {
            'id': self.id,
            'numero': getattr(self, 'numero', ''),
            'nombre': getattr(self, 'nombre', ''),
            'distrito': getattr(self, 'distrito', None),
            'departamento': getattr(self, 'departamento', None),
            'numero_finca': getattr(self, 'numero_finca', None),
            'numero_padron': getattr(self, 'numero_padron', None),
            'cantidad_manzanas': getattr(self, 'cantidad_manzanas', None),
            'cantidad_lotes': getattr(self, 'cantidad_lotes', None),
            'superficie_lotes': getattr(self, 'superficie_lotes', None),
            'superficie_calles': getattr(self, 'superficie_calles', None),
            'superficie_plaza': getattr(self, 'superficie_plaza', None),
            'superficie_total': sl + sc + sp,
            'resolucion_municipal': getattr(self, 'resolucion_municipal', None),
            'fecha_resolucion': fr,
            'propietarios': getattr(self, 'propietarios', None),
            'comision_administracion': getattr(self, 'comision_administracion', None),
            'comision_administracion_cuotas': getattr(self, 'comision_administracion_cuotas', None),
            'comision_administracion_contado': getattr(self, 'comision_administracion_contado', None),
            'comision_venta': getattr(self, 'comision_venta', None),
            'cuotas_comision': getattr(self, 'cuotas_comision', None),
            'notas': getattr(self, 'notas', None),
            'activo': getattr(self, 'activo', True)
        }

class Manzana(db.Model):
    __tablename__ = 'manzanas'
    
    id = db.Column(db.Integer, primary_key=True)
    fraccion_id = db.Column(db.Integer, db.ForeignKey('fracciones.id'), nullable=False)
    numero = db.Column(db.Integer, nullable=False)
    lotes = db.relationship('Lote', backref='manzana', lazy=True, cascade='all, delete-orphan')
    
    __table_args__ = (db.UniqueConstraint('fraccion_id', 'numero', name='_fraccion_manzana_uc'),)

class Lote(db.Model):
    __tablename__ = 'lotes'
    
    id = db.Column(db.Integer, primary_key=True)
    manzana_id = db.Column(db.Integer, db.ForeignKey('manzanas.id'), nullable=False)
    numero = db.Column(db.Integer, nullable=False)
    
    __table_args__ = (db.UniqueConstraint('manzana_id', 'numero', name='_manzana_lote_uc'),)
    cuenta_catastral = db.Column(db.String(100))
    precio = db.Column(db.Float, nullable=False)
    estado = db.Column(db.String(50), default='Libre')  # Libre, Vendido, Finalizado (listado), Recuperado, Cancelado, Reservado, Escandaloso
    frente = db.Column(db.Float)
    fondo = db.Column(db.Float)
    lado_a = db.Column(db.Float)
    lado_b = db.Column(db.Float)
    lado_x = db.Column(db.Float)
    lindero_norte = db.Column(db.String(255))
    lindero_sur = db.Column(db.String(255))
    lindero_este = db.Column(db.String(255))
    lindero_oeste = db.Column(db.String(255))
    notas = db.Column(db.Text)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    def calcular_superficie(self):
        """Calcula la superficie del lote considerando frente, fondo y lados A y B.
        Para terrenos irregulares, usa el promedio de los lados opuestos."""
        if self.frente and self.fondo and self.lado_a and self.lado_b:
            # Calcular como trapecio: promedio de lados paralelos por altura
            # Si frente y fondo son las bases paralelas, y lado_a y lado_b son las alturas
            # Usamos el promedio de las alturas
            altura_promedio = (self.lado_a + self.lado_b) / 2
            base_promedio = (self.frente + self.fondo) / 2
            return base_promedio * altura_promedio
        elif self.frente and self.fondo:
            # Fallback: si no hay lados A y B, usar solo frente * fondo
            return self.frente * self.fondo
        return 0
    
    def to_dict(self):
        manzana_num = None
        fraccion_num = None
        fraccion_nombre = None
        fraccion_id = None
        if hasattr(self, 'manzana') and self.manzana is not None:
            try:
                manzana_num = self.manzana.numero
                if hasattr(self.manzana, 'fraccion') and self.manzana.fraccion is not None:
                    fraccion_num = self.manzana.fraccion.numero
                    fraccion_nombre = self.manzana.fraccion.nombre
                    fraccion_id = self.manzana.fraccion.id
            except Exception:
                pass

        return {
            'id': self.id,
            'numero': self.numero,
            'lote': self.numero,
            'cuenta_catastral': self.cuenta_catastral,
            'precio': self.precio,
            'estado': self.estado,
            'frente': self.frente,
            'fondo': self.fondo,
            'lado_a': self.lado_a,
            'lado_b': self.lado_b,
            'lado_x': self.lado_x,
            'superficie': self.calcular_superficie(),
            'lindero_norte': self.lindero_norte,
            'lindero_sur': self.lindero_sur,
            'lindero_este': self.lindero_este,
            'lindero_oeste': self.lindero_oeste,
            'notas': self.notas,
            'manzana': manzana_num,
            'fraccion': fraccion_num,
            'fraccion_nombre': fraccion_nombre,
            'fraccion_id': fraccion_id,
            # Siempre presentes en JSON; listado catalogos rellena con nombre (string vacío si no hay venta).
            'ultimo_propietario': '',
            'propietario_cliente_id': None,
        }

class Cliente(db.Model):
    __tablename__ = 'clientes'
    
    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(50), unique=True)
    nombre = db.Column(db.String(100), nullable=False)
    apellido = db.Column(db.String(100), nullable=False)
    cedula = db.Column(db.String(20), unique=True)
    ruc = db.Column(db.String(40))
    fecha_nacimiento = db.Column(db.Date)
    pais = db.Column(db.String(100))
    estado_civil = db.Column(db.String(50))
    sexo = db.Column(db.String(10))
    ciudad = db.Column(db.String(100))
    titulo = db.Column(db.String(100))
    direccion_particular = db.Column(db.String(255))
    telefono_particular = db.Column(db.String(20))
    direccion_laboral = db.Column(db.String(255))
    telefono_laboral = db.Column(db.String(20))
    telefono_movil = db.Column(db.String(20))
    notas = db.Column(db.Text)
    activo = db.Column(db.Boolean, default=True)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    ventas = db.relationship('Venta', backref='cliente', lazy=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'codigo': self.codigo,
            'nombre': self.nombre,
            'apellido': self.apellido,
            'cedula': self.cedula,
            'ruc': self.ruc,
            'fecha_nacimiento': self.fecha_nacimiento.isoformat() if self.fecha_nacimiento else None,
            'pais': self.pais,
            'estado_civil': self.estado_civil,
            'sexo': self.sexo,
            'ciudad': self.ciudad,
            'titulo': self.titulo,
            'direccion_particular': self.direccion_particular,
            'telefono_particular': self.telefono_particular,
            'direccion_laboral': self.direccion_laboral,
            'telefono_laboral': self.telefono_laboral,
            'telefono_movil': self.telefono_movil,
            'notas': self.notas,
            'activo': self.activo
        }


class Pais(db.Model):
    __tablename__ = 'paises'

    id = db.Column(db.Integer, primary_key=True)
    nombre = db.Column(db.String(100), nullable=False, unique=True)
    codigo = db.Column(db.String(10))
    activo = db.Column(db.Boolean, default=True)

    def to_dict(self):
        return {
            'id': self.id,
            'nombre': self.nombre,
            'codigo': self.codigo,
            'activo': self.activo,
        }

class Interes(db.Model):
    __tablename__ = 'intereses'

    id = db.Column(db.Integer, primary_key=True)
    porcentaje = db.Column(db.Float, nullable=False, unique=True)
    descripcion = db.Column(db.String(100))
    activo = db.Column(db.Boolean, default=True)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self):
        return {
            'id': self.id,
            'porcentaje': self.porcentaje,
            'descripcion': self.descripcion,
            'activo': self.activo,
            'fecha_creacion': self.fecha_creacion.isoformat() if self.fecha_creacion else None,
        }

class Vendedor(db.Model):
    __tablename__ = 'vendedores'
    
    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(50), unique=True)
    nombre = db.Column(db.String(100), nullable=False)
    cedula = db.Column(db.String(20), unique=True)
    direccion = db.Column(db.String(255))
    telefono = db.Column(db.String(20))
    iniciales = db.Column(db.String(10))
    activo = db.Column(db.Boolean, default=True)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    ventas = db.relationship('Venta', backref='vendedor', lazy=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'codigo': self.codigo,
            'nombre': self.nombre,
            'cedula': self.cedula,
            'direccion': self.direccion,
            'telefono': self.telefono,
            'iniciales': self.iniciales,
            'activo': self.activo
        }

class Cobrador(db.Model):
    __tablename__ = 'cobradores'
    
    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(50), unique=True)
    nombre = db.Column(db.String(100), nullable=False)
    cedula = db.Column(db.String(20), unique=True)
    direccion = db.Column(db.String(255))
    telefono = db.Column(db.String(20))
    iniciales = db.Column(db.String(10))
    activo = db.Column(db.Boolean, default=True)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relación con Cobranza - la foreign key está en Cobranza
    # No usamos backref aquí para evitar conflictos, la relación se define en Cobranza
    
    def to_dict(self):
        return {
            'id': self.id,
            'codigo': self.codigo,
            'nombre': self.nombre,
            'cedula': self.cedula,
            'direccion': self.direccion,
            'telefono': self.telefono,
            'iniciales': self.iniciales,
            'activo': self.activo
        }

class TipoComision(db.Model):
    __tablename__ = 'tipos_comision'
    
    id = db.Column(db.Integer, primary_key=True)
    codigo = db.Column(db.String(50), unique=True, nullable=False)
    descripcion = db.Column(db.String(255))
    porcentaje = db.Column(db.Float, nullable=False)
    cuotas = db.Column(db.String(100))
    vigente = db.Column(db.Boolean, default=True)
    fecha_desde = db.Column(db.Date)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'codigo': self.codigo,
            'descripcion': self.descripcion,
            'porcentaje': self.porcentaje,
            'cuotas': self.cuotas,
            'vigente': self.vigente,
            'fecha_desde': self.fecha_desde.isoformat() if self.fecha_desde else None
        }

# MÓDULO DE GESTIÓN COMERCIAL

class Venta(db.Model):
    __tablename__ = 'ventas'
    
    id = db.Column(db.Integer, primary_key=True)
    numero_venta = db.Column(db.String(100), unique=True, nullable=False)
    fecha = db.Column(db.Date, nullable=False)
    lote_id = db.Column(db.Integer, db.ForeignKey('lotes.id'), nullable=False)
    cliente_id = db.Column(db.Integer, db.ForeignKey('clientes.id'), nullable=False)
    vendedor_id = db.Column(db.Integer, db.ForeignKey('vendedores.id'))
    precio = db.Column(db.Float, nullable=False)
    descuento_porcentaje = db.Column(db.Float, default=0)  # Mantener para compatibilidad, pero ahora almacena monto
    descuento_monto = db.Column(db.Float, default=0)  # Nuevo campo para monto de descuento
    anticipo = db.Column(db.Float, default=0)  # Anticipo pagado al momento de la venta
    refuerzo = db.Column(db.Float, default=0)  # Monto de refuerzo anual (se paga a fin de año; Refuerzo 1, 2, 3...)
    cantidad_refuerzos = db.Column(db.Integer, default=0)  # Número de refuerzos (años); total refuerzo = refuerzo * cantidad_refuerzos; descuenta del capital a cuotas
    monto_entrega = db.Column(db.Float, default=0)  # Monto de entrega; se descuenta del total y se cobra como ítem antes de cuota 1
    iva_porcentaje = db.Column(db.Integer, default=5)  # Por defecto 5%, puede ser 5 o 10
    precio_neto = db.Column(db.Float)
    forma_pago = db.Column(db.String(20), default='Credito')
    plan_comision_id = db.Column(db.Integer, db.ForeignKey('tipos_comision.id'))
    comision_porcentaje = db.Column(db.Float)
    importe_comision = db.Column(db.Float)
    cuotas_comision = db.Column(db.String(100))
    tipo_libreta = db.Column(db.String(50), default='Individual')
    cobrar_interes = db.Column(db.Boolean, default=True)
    porcentaje_interes = db.Column(db.Float, default=0)
    iva_interes = db.Column(db.Boolean, default=True)
    cantidad_cuotas = db.Column(db.Integer, default=1)
    fecha_inicio = db.Column(db.Date)
    fecha_primer_refuerzo = db.Column(db.Date)
    dia_vencimiento = db.Column(db.Integer, default=10)
    usuario_registra_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'))
    numero_ventas_lote = db.Column(db.Integer, default=1)
    estado = db.Column(db.String(50), default='Reserva')
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    numero_factura = db.Column(db.String(100))
    numero_contrato = db.Column(db.String(100))
    fecha_entrega = db.Column(db.Date, nullable=True)  # Cuando está definida, se puede imprimir factura de entrega
    
    lote = db.relationship('Lote')
    plan_comision = db.relationship('TipoComision')
    usuario_registra = db.relationship('Usuario')
    cuotas = db.relationship('Cuota', backref='venta', lazy=True, cascade='all, delete-orphan')
    historial_cambios = db.relationship('HistorialVenta', backref='venta', lazy=True, cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'numero_venta': self.numero_venta,
            'fecha': self.fecha.isoformat(),
            'lote_id': self.lote_id,
            'cliente_id': self.cliente_id,
            'vendedor_id': self.vendedor_id,
            'precio': self.precio,
            'descuento_porcentaje': self.descuento_porcentaje,
            'descuento_monto': getattr(self, 'descuento_monto', None),
            'anticipo': getattr(self, 'anticipo', 0) or 0,
            'refuerzo': getattr(self, 'refuerzo', 0) or 0,
            'cantidad_refuerzos': getattr(self, 'cantidad_refuerzos', 0) or 0,
            'iva_porcentaje': self.iva_porcentaje,
            'precio_neto': self.precio_neto,
            'forma_pago': self.forma_pago,
            'plan_comision_id': self.plan_comision_id,
            'comision_porcentaje': self.comision_porcentaje,
            'importe_comision': self.importe_comision,
            'cuotas_comision': self.cuotas_comision,
            'tipo_libreta': self.tipo_libreta,
            'cobrar_interes': self.cobrar_interes,
            'porcentaje_interes': self.porcentaje_interes,
            'iva_interes': self.iva_interes,
            'cantidad_cuotas': self.cantidad_cuotas or (len(self.cuotas) if self.cuotas else 0),
            'fecha_inicio': self.fecha_inicio.isoformat() if self.fecha_inicio else None,
            'fecha_primer_refuerzo': self.fecha_primer_refuerzo.isoformat() if self.fecha_primer_refuerzo else None,
            'dia_vencimiento': self.dia_vencimiento,
            'numero_ventas_lote': self.numero_ventas_lote,
            'estado': self.estado,
            'numero_factura': self.numero_factura,
            'numero_contrato': self.numero_contrato,
            'fecha_entrega': self.fecha_entrega.isoformat() if self.fecha_entrega else None,
            'monto_entrega': getattr(self, 'monto_entrega', 0) or 0,
        }

# MÓDULO DE HISTORIAL DE VENTAS

class HistorialVenta(db.Model):
    __tablename__ = 'historial_ventas'
    
    id = db.Column(db.Integer, primary_key=True)
    venta_id = db.Column(db.Integer, db.ForeignKey('ventas.id'), nullable=False)
    cliente_id_anterior = db.Column(db.Integer, db.ForeignKey('clientes.id'))
    cliente_id_nuevo = db.Column(db.Integer, db.ForeignKey('clientes.id'), nullable=False)
    fecha_cambio = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    usuario_cambio_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'))
    motivo = db.Column(db.String(255))
    observaciones = db.Column(db.Text)
    
    cliente_anterior = db.relationship('Cliente', foreign_keys=[cliente_id_anterior])
    cliente_nuevo = db.relationship('Cliente', foreign_keys=[cliente_id_nuevo])
    usuario_cambio = db.relationship('Usuario')
    
    def to_dict(self):
        return {
            'id': self.id,
            'venta_id': self.venta_id,
            'cliente_id_anterior': self.cliente_id_anterior,
            'cliente_id_nuevo': self.cliente_id_nuevo,
            'fecha_cambio': self.fecha_cambio.isoformat() if self.fecha_cambio else None,
            'usuario_cambio_id': self.usuario_cambio_id,
            'motivo': self.motivo,
            'observaciones': self.observaciones,
            'cliente_anterior': self.cliente_anterior.to_dict() if self.cliente_anterior else None,
            'cliente_nuevo': self.cliente_nuevo.to_dict() if self.cliente_nuevo else None,
            'usuario_cambio_nombre': self.usuario_cambio.nombre if self.usuario_cambio else None
        }

# MÓDULO DE TESORERÍA

class Cuota(db.Model):
    __tablename__ = 'cuotas'
    __table_args__ = (
        db.UniqueConstraint('venta_id', 'numero_cuota', name='uq_cuota_venta_numero'),
    )
    
    id = db.Column(db.Integer, primary_key=True)
    venta_id = db.Column(db.Integer, db.ForeignKey('ventas.id'), nullable=False)
    numero_cuota = db.Column(db.Integer, nullable=False)
    fecha_vencimiento = db.Column(db.Date, nullable=False)
    capital = db.Column(db.Float, nullable=False)
    interes = db.Column(db.Float, default=0)
    iva = db.Column(db.Float, default=0)
    total = db.Column(db.Float, nullable=False)
    estado = db.Column(db.String(50), default='Pendiente')  # Pendiente, Pagada, Vencida
    saldo = db.Column(db.Float)
    concepto = db.Column(db.String(255), nullable=True)  # Notas / pago adelantado aplicado, etc.
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    cobranzas = db.relationship('Cobranza', backref='cuota', lazy=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'venta_id': self.venta_id,
            'numero_cuota': self.numero_cuota,
            'fecha_vencimiento': self.fecha_vencimiento.isoformat(),
            'capital': self.capital or 0,
            'interes': self.interes if self.interes is not None else 0,
            'iva': self.iva or 0,
            'total': self.total or 0,
            'estado': self.estado,
            'saldo': self.saldo,
            'concepto': self.concepto,
        }

class Cobranza(db.Model):
    __tablename__ = 'cobranzas'
    
    id = db.Column(db.Integer, primary_key=True)
    numero_recibo = db.Column(db.String(100), unique=True)  # Mantener por compatibilidad
    numero_factura = db.Column(db.String(100), unique=True)  # Nuevo campo para número de factura
    cuota_id = db.Column(db.Integer, db.ForeignKey('cuotas.id'), nullable=True)  # Null para tipo entrega/refuerzo
    venta_id = db.Column(db.Integer, db.ForeignKey('ventas.id'), nullable=True)  # Obligatorio para tipo entrega/refuerzo
    tipo_cobranza = db.Column(db.String(20), default='cuota')  # 'cuota' | 'entrega' | 'refuerzo' | 'contado'
    fecha_cobro = db.Column(db.Date, nullable=False)
    cobrador_id = db.Column(db.Integer, db.ForeignKey('cobradores.id'))
    concepto = db.Column(db.String(255))
    importe_cuota = db.Column(db.Float)
    iva_cobrado = db.Column(db.Float, default=0)
    interes_cobrado = db.Column(db.Float, default=0)
    otros_cargos = db.Column(db.Float, default=0)
    descuento_capital = db.Column(db.Float, default=0)
    descuento_interes = db.Column(db.Float, default=0)
    subtotal = db.Column(db.Float)
    total_cobrado = db.Column(db.Float, nullable=False)
    comision_administrativa = db.Column(db.Float, default=0)  # % sobre cuota+interés (por administración); descontado del total para reportes
    nuevo_saldo = db.Column(db.Float)
    cierre_caja_id = db.Column(db.Integer, db.ForeignKey('cierres_caja.id'))
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    anulado = db.Column(db.Boolean, default=False)
    fecha_anulacion = db.Column(db.DateTime)
    usuario_anula_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'))
    # JSON: {"lineas":[{"cuota_id":int,"aplicado_al_saldo":float}], "adelantado":{"cuota_id":int,"monto":float}?}
    # Para cobranzas de registrar-multiple: permite anular restaurando cada cuota + el adelantado.
    desglose_cuotas_json = db.Column(db.Text)

    cobrador = db.relationship('Cobrador', foreign_keys=[cobrador_id])
    usuario_anula = db.relationship('Usuario', foreign_keys=[usuario_anula_id])
    venta = db.relationship('Venta', foreign_keys=[venta_id], backref='cobranzas_extra')

    def inferir_tipo_cobranza(self):
        """
        Con cuota_id → siempre cuota. Sin cuota_id: primero por concepto (corrige BD con default 'cuota'),
        luego por tipo guardado.
        """
        if self.cuota_id:
            return 'cuota'
        con = (self.concepto or '').lower()
        if 'refuerzo' in con:
            return 'refuerzo'
        if 'entrega' in con:
            return 'entrega'
        if 'contado' in con or 'pago al contado' in con:
            return 'contado'
        t = getattr(self, 'tipo_cobranza', None)
        if t is not None and str(t).strip() != '':
            return str(t).strip().lower()
        return 'cuota'
    
    def to_dict(self):
        return {
            'id': self.id,
            'numero_recibo': self.numero_recibo,  # Mantener por compatibilidad
            'numero_factura': self.numero_factura or self.numero_recibo,  # Usar numero_factura si existe
            'cuota_id': self.cuota_id,
            'venta_id': self.venta_id,
            'tipo_cobranza': self.inferir_tipo_cobranza(),
            'fecha_cobro': self.fecha_cobro.isoformat(),
            'concepto': self.concepto,
            'importe_cuota': self.importe_cuota,
            'iva_cobrado': self.iva_cobrado,
            'interes_cobrado': self.interes_cobrado,
            'otros_cargos': self.otros_cargos,
            'descuento_capital': self.descuento_capital,
            'descuento_interes': self.descuento_interes,
            'subtotal': self.subtotal,
            'total_cobrado': self.total_cobrado,
            'comision_administrativa': getattr(self, 'comision_administrativa', 0) or 0,
            'nuevo_saldo': self.nuevo_saldo,
            'cierre_caja_id': self.cierre_caja_id,
            'cobrador_id': self.cobrador_id,
            'cobrador_nombre': self.cobrador.nombre if self.cobrador else "Oficina",
            'fecha_creacion': self.fecha_creacion.isoformat() if self.fecha_creacion else None,
            'anulado': self.anulado,
            'fecha_anulacion': self.fecha_anulacion.isoformat() if self.fecha_anulacion else None,
            'usuario_anula_id': self.usuario_anula_id
        }

# MÓDULO DE CIERRE DE CAJA

class CierreCaja(db.Model):
    __tablename__ = 'cierres_caja'
    
    id = db.Column(db.Integer, primary_key=True)
    numero_planilla = db.Column(db.Integer, unique=True)
    fecha_cierre = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    usuario_id = db.Column(db.Integer, db.ForeignKey('usuarios.id'), nullable=False)
    total_cobranzas = db.Column(db.Float, default=0)
    total_iva = db.Column(db.Float, default=0)
    total_intereses = db.Column(db.Float, default=0)
    cantidad_recibos = db.Column(db.Integer, default=0)
    observaciones = db.Column(db.Text)
    fecha_creacion = db.Column(db.DateTime, default=datetime.utcnow)
    
    usuario = db.relationship('Usuario')
    cobranzas = db.relationship('Cobranza', backref='cierre_caja', lazy=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'numero_planilla': self.numero_planilla,
            'fecha_cierre': self.fecha_cierre.isoformat(),
            'usuario': self.usuario.usuario if self.usuario else None,
            'total_cobranzas': self.total_cobranzas,
            'total_iva': self.total_iva,
            'total_intereses': self.total_intereses,
            'cantidad_recibos': self.cantidad_recibos,
            'observaciones': self.observaciones
        }

# MÓDULO DE CONFIGURACIÓN DEL SISTEMA

class ConfiguracionSistema(db.Model):
    __tablename__ = 'configuracion_sistema'
    
    id = db.Column(db.Integer, primary_key=True)
    clave = db.Column(db.String(100), unique=True, nullable=False)
    valor = db.Column(db.Text)
    tipo = db.Column(db.String(50), default='string')  # string, number, boolean, json
    descripcion = db.Column(db.String(255))
    fecha_actualizacion = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    def to_dict(self):
        valor_convertido = self.valor
        if self.tipo == 'number':
            try:
                valor_convertido = float(self.valor) if '.' in self.valor else int(self.valor)
            except:
                valor_convertido = 0
        elif self.tipo == 'boolean':
            valor_convertido = self.valor.lower() == 'true'
        elif self.tipo == 'json':
            try:
                import json
                valor_convertido = json.loads(self.valor)
            except:
                valor_convertido = {}
        
        return {
            'clave': self.clave,
            'valor': valor_convertido,
            'tipo': self.tipo,
            'descripcion': self.descripcion
        }
