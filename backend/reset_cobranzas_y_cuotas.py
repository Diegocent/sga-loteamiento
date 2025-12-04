"""
Script para resetear cobranzas y cuotas de ventas activas
- Elimina todas las cobranzas (o las anula)
- Actualiza todas las cuotas de ventas activas a estado 'Pendiente'
- Restaura los saldos de las cuotas a su valor original (total)
"""

import sys
import os

# Agregar el directorio actual al path para importar módulos
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app import app
from models import db, Venta, Cuota, Cobranza
from sqlalchemy import or_

# Asegurar que la app esté inicializada
with app.app_context():
    db.create_all()

def reset_cobranzas_y_cuotas():
    """Resetea todas las cobranzas y cuotas de ventas activas"""
    
    with app.app_context():
        try:
            print("=" * 60)
            print("SCRIPT DE RESETEO DE COBRANZAS Y CUOTAS")
            print("=" * 60)
            print()
            
            # 1. Obtener todas las cobranzas
            cobranzas = Cobranza.query.all()
            total_cobranzas = len(cobranzas)
            print(f"📊 Total de cobranzas encontradas: {total_cobranzas}")
            
            # 2. Eliminar todas las cobranzas
            if total_cobranzas > 0:
                print(f"🗑️  Eliminando {total_cobranzas} cobranzas...")
                for cobranza in cobranzas:
                    db.session.delete(cobranza)
                db.session.flush()
                print("✅ Cobranzas eliminadas correctamente")
            else:
                print("ℹ️  No hay cobranzas para eliminar")
            
            # 3. Obtener todas las ventas activas
            ventas_activas = Venta.query.filter(
                or_(Venta.estado == 'Vendido', Venta.estado == 'Activo')
            ).all()
            total_ventas = len(ventas_activas)
            print()
            print(f"📊 Total de ventas activas encontradas: {total_ventas}")
            
            # 4. Actualizar todas las cuotas de ventas activas
            total_cuotas_actualizadas = 0
            if total_ventas > 0:
                print(f"🔄 Actualizando cuotas de {total_ventas} ventas activas...")
                
                for venta in ventas_activas:
                    cuotas_venta = Cuota.query.filter_by(venta_id=venta.id).all()
                    
                    for cuota in cuotas_venta:
                        # Restaurar estado a Pendiente
                        cuota.estado = 'Pendiente'
                        
                        # Restaurar saldo al total original
                        # Si el saldo es None, se establece al total
                        cuota.saldo = cuota.total
                        
                        total_cuotas_actualizadas += 1
                    
                    db.session.flush()
                
                print(f"✅ {total_cuotas_actualizadas} cuotas actualizadas correctamente")
            else:
                print("ℹ️  No hay ventas activas para actualizar")
            
            # 5. Hacer commit de todos los cambios
            print()
            print("💾 Guardando cambios en la base de datos...")
            db.session.commit()
            print("✅ Cambios guardados correctamente")
            
            print()
            print("=" * 60)
            print("RESUMEN:")
            print("=" * 60)
            print(f"  • Cobranzas eliminadas: {total_cobranzas}")
            print(f"  • Ventas activas procesadas: {total_ventas}")
            print(f"  • Cuotas actualizadas: {total_cuotas_actualizadas}")
            print("=" * 60)
            print()
            print("✅ Proceso completado exitosamente")
            print()
            
        except Exception as e:
            db.session.rollback()
            print()
            print("=" * 60)
            print("❌ ERROR durante el proceso:")
            print("=" * 60)
            print(f"  {str(e)}")
            print()
            print("🔄 Se ha realizado rollback de los cambios")
            print()
            raise

if __name__ == '__main__':
    print()
    print("⚠️  ADVERTENCIA: Este script eliminará TODAS las cobranzas")
    print("   y reseteará TODAS las cuotas de ventas activas a estado 'Pendiente'")
    print()
    respuesta = input("¿Está seguro de que desea continuar? (escriba 'SI' para confirmar): ")
    
    if respuesta.upper() == 'SI':
        reset_cobranzas_y_cuotas()
    else:
        print()
        print("❌ Proceso cancelado por el usuario")
        print()

