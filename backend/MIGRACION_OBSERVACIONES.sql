-- Migración: observaciones recibidas (entrega, refuerzo, comisión administración doble %, comisión en cobranza)
--
-- USO AL ACTUALIZAR (sistema ya instalado):
-- 1. Hacer backup de la base de datos antes de ejecutar.
-- 2. Ejecutar este script contra tu base (ej. sqlite3 mi.db < MIGRACION_OBSERVACIONES.sql o en tu cliente MySQL).
-- 3. Si una línea falla porque la columna ya existe, omitir o comentar esa línea; no se pierden datos.
-- 4. Solo se AGREGAN columnas (con DEFAULT) o se permite NULL; no se borran ni se sobrescriben datos.
--
-- Si tu tabla cobranzas tiene cuota_id NOT NULL y usas MySQL/MariaDB/PostgreSQL, descomentar la línea
-- "MODIFY COLUMN cuota_id" más abajo para poder registrar cobros de entrega/refuerzo (sin cuota).

-- ========== VENTAS ==========
-- Fecha de entrega (para poder imprimir factura de entrega)
ALTER TABLE ventas ADD COLUMN fecha_entrega DATE NULL;

-- Monto de entrega (se descuenta del total, se cobra antes de la cuota 1)
ALTER TABLE ventas ADD COLUMN monto_entrega FLOAT DEFAULT 0;

-- Cantidad de refuerzos (capital a cuotas = total - entrega - refuerzo_anual × cantidad_refuerzos)
ALTER TABLE ventas ADD COLUMN cantidad_refuerzos INTEGER DEFAULT 0;

-- ========== FRACCIONES ==========
-- Dos porcentajes de comisión por administración (a cuotas y al contado)
ALTER TABLE fracciones ADD COLUMN comision_administracion_cuotas FLOAT NULL;
ALTER TABLE fracciones ADD COLUMN comision_administracion_contado FLOAT NULL;

-- ========== COBRANZAS ==========
-- Comisión administrativa (% sobre cuota+interés; para reportes)
ALTER TABLE cobranzas ADD COLUMN comision_administrativa FLOAT DEFAULT 0;

-- Permitir cuota_id NULL (solo MySQL/MariaDB/PostgreSQL; en SQLite omitir esta línea)
-- ALTER TABLE cobranzas MODIFY COLUMN cuota_id INT NULL;

-- venta_id y tipo_cobranza (para registrar cobro de entrega y refuerzo por venta)
ALTER TABLE cobranzas ADD COLUMN venta_id INTEGER NULL;
ALTER TABLE cobranzas ADD COLUMN tipo_cobranza VARCHAR(20) DEFAULT 'cuota';
