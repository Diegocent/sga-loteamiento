// Servicio centralizado para comunicación con backend
// Este archivo contiene funciones preparadas para conectar con tu API

/** Base URL siempre termina en /api (corrige .env con solo http://localhost:5000). */
function resolveApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
  if (!raw) return "http://localhost:5000/api"
  const noTrail = raw.replace(/\/+$/, "")
  if (/\/api$/i.test(noTrail)) return noTrail
  return `${noTrail}/api`
}

const API_BASE_URL = resolveApiBaseUrl()
// Solo en desarrollo: evita ruido en consola que puede afectar rendimiento e interfaz
const DEBUG_NETWORK = import.meta.env.DEV && !!import.meta.env.VITE_DEBUG_NETWORK

import { useAuthStore } from "@/store/authStore"

class ApiService {
  private getAuthToken(): string | null {
    try {
      const token = localStorage.getItem("auth_token")
      return token
    } catch {
      return null
    }
  }

  private handleLogout() {
    try {
      // Sync auth store state so ProtectedRoute / login don't cause immediate redirect loops
      const logout = useAuthStore.getState().logout
      if (logout) logout()
    } catch (e) {
      // ignore
    }
    // still remove any persisted tokens just in case
    try {
      localStorage.removeItem("auth_token")
      localStorage.removeItem("auth_user")
    } catch (e) {
      // ignore
    }
    // navigate to login page (keep existing behavior but after store sync)
    // Solo redirigir si no estamos ya en la página de login
    if (window.location.pathname !== '/login') {
      window.location.href = "/login"
    }
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`

    const config: RequestInit = {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(this.getAuthToken() && {
          Authorization: `Bearer ${this.getAuthToken()}`,
        }),
        ...options.headers,
      },
    }

    // Agregar timeout a las peticiones para evitar que se queden colgadas
    const timeout = 30000; // 30 segundos
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, timeout);

    try {
      if (DEBUG_NETWORK) {
        console.log('[ApiService] Realizando petición:', { method: options.method || 'GET', url });
      }
      const response = await fetch(url, {
        ...config,
        signal: controller.signal
      })
      
      clearTimeout(timeoutId);

      if (response.status === 401) {
        // Token inválido o expirado - desloguear solo si NO es una petición de login
        // Durante el login, un 401 significa credenciales inválidas, no sesión expirada
        const isLoginRequest = url.includes('/auth/login');
        if (!isLoginRequest) {
          this.handleLogout()
          throw new Error('Sesión expirada. Por favor, inicie sesión nuevamente.')
        }
        // Si es login, dejar que el error se propague normalmente
      }

      if (!response.ok) {
        // try to parse error body and attach it to the thrown Error so callers can inspect fields
        let errorBody: any = null
        try {
          errorBody = await response.json()
        } catch (e) {
          /* ignore parse errors */
        }

        if (DEBUG_NETWORK) {
          console.error('[ApiService] Error en petición:', {
            url,
            status: response.status,
            statusText: response.statusText,
            errorBody
          });
        }

        // Flask-JWT-Extended responde sus propios errores (token inválido/expirado/con
        // formato viejo, firma inválida, etc.) con {"msg": "..."} y status 401 o 422.
        // Ningún endpoint propio de la app usa esa clave, así que es una señal confiable
        // de que el token guardado ya no es válido (p.ej. tras actualizar el backend) y
        // conviene desloguear para forzar un login nuevo en vez de repetir el error en
        // cada petición.
        const isJwtError = typeof errorBody?.msg === 'string' && (response.status === 401 || response.status === 422)
        const isLoginRequest = url.includes('/auth/login');
        if (isJwtError && !isLoginRequest) {
          this.handleLogout()
          throw new Error('Sesión expirada o inválida. Por favor, inicie sesión nuevamente.')
        }

        const errMessage =
          (errorBody && (errorBody.msg || errorBody.error || errorBody.message || null)) ||
          (errorBody && errorBody.errors
            ? // if field errors exist, include the first message
              Object.values(errorBody.errors)
                .flat()
                .join(", ")
            : `HTTP error! status: ${response.status}`)

        const err = new Error(errMessage)
        // attach parsed body for higher-level handling
        ;(err as any).body = errorBody
        ;(err as any).status = response.status
        throw err
      }

      // Manejar respuestas vacías (204 No Content)
      const contentType = response.headers.get('content-type');
      if (response.status === 204 || !contentType || !contentType.includes('application/json')) {
        return { message: 'Operación exitosa' };
      }
      
      const data = await response.json()
      return data
    } catch (error: any) {
      clearTimeout(timeoutId);
      if (DEBUG_NETWORK) {
        console.error('[ApiService] Error en request:', { url, error });
      }
      
      if (error?.name === 'AbortError' || error?.message?.includes('timeout')) {
        if (DEBUG_NETWORK) {
          console.warn('[ApiService] Timeout en petición, pero NO deslogueando', { url });
        }
        throw new Error('La petición tardó demasiado tiempo. El servidor puede estar ocupado. Por favor, intente nuevamente.');
      }
      
      // NO desloguear automáticamente por errores de conexión
      // Solo desloguear si es un error de autenticación real (401) o token inválido
      // Los errores de conexión son temporales y no deben desloguear al usuario
      const isLoginRequest = url.includes('/auth/login');
      
      // Solo desloguear si:
      // 1. NO es una petición de login
      // 2. Es un error 401 (autenticación) O el error específicamente menciona token inválido
      // 3. NO es un error de conexión de red (Failed to fetch, ERR_CONNECTION_REFUSED, etc.)
      const isConnectionError = 
        error?.message?.includes('Failed to fetch') ||
        error?.message?.includes('ERR_CONNECTION_REFUSED') ||
        error?.message?.includes('NetworkError') ||
        error?.message?.includes('Network request failed') ||
        error?.name === 'TypeError' && error?.message?.includes('fetch');
      
      const isAuthError = 
        error?.status === 401 ||
        (error?.body && (
          error?.body?.error?.toLowerCase()?.includes('token') || 
          error?.body?.message?.toLowerCase()?.includes('token') ||
          error?.body?.error?.toLowerCase()?.includes('unauthorized') ||
          error?.body?.message?.toLowerCase()?.includes('unauthorized')
        ));
      
      if (!isLoginRequest && isAuthError && !isConnectionError) {
        if (this.getAuthToken()) {
          if (DEBUG_NETWORK) {
            console.warn('[ApiService] Error de autenticación. Deslogueando usuario...');
          }
          this.handleLogout()
        }
      }
      // isConnectionError: no desloguear, no loguear en consola para no interferir con la interfaz
      
      throw error
    }
  }

  // AUTENTICACIÓN
  async login(usuario: string, password: string) {
    return this.request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ usuario, password }),
    })
  }

  async getCurrentUser() {
    return this.request("/auth/me")
  }

  // CATALOGOS / MAESTROS
  async getFracciones() {
    return this.request("/catalogos/fracciones")
  }

  async getFraccion(id: number) {
    return this.request(`/catalogos/fracciones/${id}`)
  }

  async createFraccion(payload: any) {
    return this.request(`/catalogos/fracciones`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async updateFraccion(id: number, payload: any) {
    return this.request(`/catalogos/fracciones/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async deleteFraccion(id: number) {
    return this.request(`/catalogos/fracciones/${id}`, { method: "DELETE" })
  }

  async getClientes() {
    return this.request("/catalogos/clientes")
  }

  async getCliente(id: number) {
    return this.request(`/catalogos/clientes/${id}`)
  }

  async createCliente(payload: any) {
    return this.request(`/catalogos/clientes`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async updateCliente(id: number, payload: any) {
    return this.request(`/catalogos/clientes/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async deleteCliente(id: number) {
    return this.request(`/catalogos/clientes/${id}`, { method: "DELETE" })
  }

  async getVendedores() {
    return this.request("/catalogos/vendedores")
  }

  async getVendedor(id: number) {
    return this.request(`/catalogos/vendedores/${id}`)
  }

  async createVendedor(payload: any) {
    return this.request(`/catalogos/vendedores`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async updateVendedor(id: number, payload: any) {
    return this.request(`/catalogos/vendedores/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async deleteVendedor(id: number) {
    return this.request(`/catalogos/vendedores/${id}`, { method: "DELETE" })
  }

  async getCobradores() {
    return this.request("/catalogos/cobradores")
  }

  async getCobrador(id: number) {
    return this.request(`/catalogos/cobradores/${id}`)
  }

  async createCobrador(payload: any) {
    return this.request(`/catalogos/cobradores`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async updateCobrador(id: number, payload: any) {
    return this.request(`/catalogos/cobradores/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async deleteCobrador(id: number) {
    return this.request(`/catalogos/cobradores/${id}`, { method: "DELETE" })
  }

  async getTiposComision() {
    return this.request("/catalogos/tipos-comision")
  }

  async getTipoComision(id: number) {
    return this.request(`/catalogos/tipos-comision/${id}`)
  }

  async createTipoComision(payload: any) {
    return this.request(`/catalogos/tipos-comision`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async updateTipoComision(id: number, payload: any) {
    return this.request(`/catalogos/tipos-comision/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async deleteTipoComision(id: number) {
    return this.request(`/catalogos/tipos-comision/${id}`, {
      method: "DELETE",
    })
  }

  async getUsuarios() {
    return this.request("/catalogos/usuarios")
  }

  async getUsuario(id: number) {
    return this.request(`/catalogos/usuarios/${id}`)
  }

  async createUsuario(payload: any) {
    return this.request(`/catalogos/usuarios`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async updateUsuario(id: number, payload: any) {
    return this.request(`/catalogos/usuarios/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async deleteUsuario(id: number) {
    return this.request(`/catalogos/usuarios/${id}`, { method: "DELETE" })
  }

  // LOTES
  async getLotes() {
    return this.request("/catalogos/lotes")
  }

  async getLote(id: number) {
    return this.request(`/catalogos/lotes/${id}`)
  }

  async createLote(payload: any) {
    return this.request(`/catalogos/lotes`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async updateLote(id: number, payload: any) {
    return this.request(`/catalogos/lotes/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async deleteLote(id: number) {
    return this.request(`/catalogos/lotes/${id}`, { method: "DELETE" })
  }

  // PAISES
  async getPaises() {
    return this.request("/catalogos/paises")
  }

  async createPais(payload: any) {
    return this.request(`/catalogos/paises`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async deletePais(id: number) {
    return this.request(`/catalogos/paises/${id}`, { method: "DELETE" })
  }

  // INTERESES
  async getIntereses() {
    return this.request("/catalogos/intereses")
  }

  async createInteres(payload: any) {
    return this.request(`/catalogos/intereses`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async deleteInteres(id: number) {
    return this.request(`/catalogos/intereses/${id}`, { method: "DELETE" })
  }

  // VENTAS
  async getVentas() {
    return this.request("/ventas")
  }

  async getVenta(id: number) {
    return this.request(`/ventas/${id}`)
  }

  async createVenta(payload: any) {
    return this.request("/ventas", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async updateVenta(id: number, payload: any) {
    return this.request(`/ventas/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async deleteVenta(id: number) {
    return this.request(`/ventas/${id}`, { method: "DELETE" })
  }

  // Reportes
  async getEstadoCuenta(clienteId: number, ventaId?: number, incluir: string = 'todas') {
    const params = new URLSearchParams({ cliente_id: clienteId.toString(), incluir })
    if (ventaId) params.append('venta_id', ventaId.toString())
    return this.request(`/reportes/estado-cuenta?${params}`)
  }

  async getClientesAtrasados(fechaCorte?: string, fraccionId?: number, incluirTelefono: boolean = true, incluirDireccion: boolean = true) {
    const params = new URLSearchParams()
    if (fechaCorte) params.append('fecha_corte', fechaCorte)
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    params.append('incluir_telefono', incluirTelefono.toString())
    params.append('incluir_direccion', incluirDireccion.toString())
    return this.request(`/reportes/clientes-atrasados?${params}`)
  }

  async getClientesReclamo(fechaCorte?: string, fraccionId?: number, incluirTelefono: boolean = true, incluirDireccion: boolean = true) {
    return this.getClientesAtrasados(fechaCorte, fraccionId, incluirTelefono, incluirDireccion)
  }

  async getComisionVendedores(fechaDesde?: string, fechaHasta?: string) {
    const params = new URLSearchParams()
    if (fechaDesde) params.append('fecha_desde', fechaDesde)
    if (fechaHasta) params.append('fecha_hasta', fechaHasta)
    const queryString = params.toString()
    return this.request(`/reportes/comision-vendedores${queryString ? '?' + queryString : ''}`)
  }

  async getSaldoFraccion(fraccionId?: number, fechaCorte?: string) {
    const params = new URLSearchParams()
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    if (fechaCorte) params.append('fecha_corte', fechaCorte)
    return this.request(`/reportes/saldo-fraccion?${params}`)
  }

  async getComparativoCobranza(fechaDesde: string, fechaHasta: string) {
    const params = new URLSearchParams({ fecha_desde: fechaDesde, fecha_hasta: fechaHasta })
    return this.request(`/reportes/comparativo-cobranza?${params}`)
  }

  async getRegistroLotes(clienteId: number, fraccionId?: number, manzana?: string, lote?: string) {
    const params = new URLSearchParams({ cliente_id: clienteId.toString() })
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    if (manzana) params.append('manzana', manzana)
    if (lote) params.append('lote', lote)
    return this.request(`/reportes/registro-lotes?${params}`)
  }

  async getVentasPeriodo(fechaDesde: string, fechaHasta: string, fraccionId?: number, vendedorId?: number) {
    const params = new URLSearchParams({ fecha_desde: fechaDesde, fecha_hasta: fechaHasta })
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    if (vendedorId) params.append('vendedor_id', vendedorId.toString())
    return this.request(`/reportes/ventas-periodo?${params}`)
  }

  async getCobranzasPeriodo(fechaDesde: string, fechaHasta: string, fraccionId?: number, estado?: string) {
    const params = new URLSearchParams({ fecha_desde: fechaDesde, fecha_hasta: fechaHasta })
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    if (estado) params.append('estado', estado)
    return this.request(`/reportes/cobranzas-periodo?${params}`)
  }

  async getLotesDisponibles(fraccionId?: number, estado?: string) {
    const params = new URLSearchParams()
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    if (estado) params.append('estado', estado)
    return this.request(`/reportes/lotes-disponibles?${params}`)
  }

  async getConsultaTransferencias(clienteId?: number, fraccionId?: number, fechaDesde?: string, fechaHasta?: string) {
    const params = new URLSearchParams()
    if (clienteId) params.append('cliente_id', clienteId.toString())
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    if (fechaDesde) params.append('fecha_desde', fechaDesde)
    if (fechaHasta) params.append('fecha_hasta', fechaHasta)
    return this.request(`/reportes/consulta-transferencias?${params}`)
  }

  // Nuevos reportes faltantes
  async getPlanillaCaja(fecha?: string) {
    const params = new URLSearchParams()
    if (fecha) params.append('fecha', fecha)
    return this.request(`/reportes/planilla-caja?${params}`)
  }

  async getCobranzasRealizadas(fechaDesde?: string, fechaHasta?: string, fraccionId?: number) {
    const params = new URLSearchParams()
    if (fechaDesde) params.append('fecha_desde', fechaDesde)
    if (fechaHasta) params.append('fecha_hasta', fechaHasta)
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    return this.request(`/reportes/cobranzas-realizadas?${params}`)
  }

  async getConsultaVencimientos(fraccionId?: number, manzana?: string, lote?: string, vencidosHasta?: string) {
    const params = new URLSearchParams()
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    if (manzana) params.append('manzana', manzana)
    if (lote) params.append('lote', lote)
    if (vencidosHasta) params.append('vencidos_hasta', vencidosHasta)
    return this.request(`/reportes/consulta-vencimientos?${params}`)
  }

  async getRendicionPropietario(fechaDesde: string, fechaHasta: string, fraccionId?: number) {
    const params = new URLSearchParams({ fecha_desde: fechaDesde, fecha_hasta: fechaHasta })
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    return this.request(`/reportes/rendicion-propietario?${params}`)
  }

  async getPresupuestoCobranza(mes?: string, fraccionId?: number) {
    const params = new URLSearchParams()
    if (mes) params.append('mes', mes)
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    return this.request(`/reportes/presupuesto-cobranza?${params}`)
  }

  async getClientesPorFraccion(fraccionId?: number) {
    const params = new URLSearchParams()
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    return this.request(`/reportes/clientes-por-fraccion?${params}`)
  }

  async getConsultaFracciones() {
    return this.request('/reportes/consulta-fracciones')
  }

  async getCuadroAnualIngresos(anio?: number, fraccionId?: number) {
    const params = new URLSearchParams()
    if (anio) params.append('anio', anio.toString())
    if (fraccionId) params.append('fraccion_id', fraccionId.toString())
    return this.request(`/reportes/cuadro-anual-ingresos?${params}`)
  }

  async getDocumentosCobrar(vencidosHasta?: string) {
    const params = new URLSearchParams()
    if (vencidosHasta) params.append('vencidos_hasta', vencidosHasta)
    return this.request(`/reportes/documentos-cobrar?${params}`)
  }

  // Dashboard
  async getDashboardEstadisticas() {
    return this.request('/dashboard/estadisticas')
  }

  async getLoteByUbicacion(fraccionId: number, manzana: number, lote: number) {
    return this.request(`/ventas/lote/${fraccionId}/${manzana}/${lote}`)
  }

  async getHistorialLote(loteId: number) {
    return this.request(`/ventas/lote/${loteId}/historial`)
  }

  async getHistorialVenta(ventaId: number) {
    return this.request(`/ventas/${ventaId}/historial`)
  }

  // COBRANZAS
  async getCobranzas() {
    return this.request("/cobranzas")
  }

  /** Saldo pendiente total de la operación (mismo criterio que "nuevo saldo" tras entrega/refuerzo). */
  async getSaldoOperacionVenta(ventaId: number) {
    return this.request(`/cobranzas/saldo-operacion/${ventaId}`)
  }

  async createCobranza(payload: any) {
    return this.request("/cobranzas", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async getCuotasVencidas(fraccionId: number, manzana: number | string, lote: number) {
    const params = new URLSearchParams({
      fraccion_id: fraccionId.toString(),
      manzana: String(manzana),
      lote: lote.toString(),
      _: String(Date.now()),
    })
    return this.request(`/cobranzas/cuotas-vencidas?${params.toString()}`)
  }

  /** Plan completo para PDF: cuotas pagadas (con fecha) + pendientes + entrega/refuerzos */
  async getEstadoCuentaDetalle(fraccionId: number, manzana: number | string, lote: number) {
    const params = new URLSearchParams({
      fraccion_id: fraccionId.toString(),
      manzana: String(manzana),
      lote: lote.toString()
    });
    return this.request(`/cobranzas/estado-cuenta-detalle?${params.toString()}`)
  }

  async getClienteCuotas(clienteId: number) {
    return this.request(`/cobranzas/cliente/${clienteId}/cuotas`)
  }

  async registrarCobranzasMultiples(payload: any) {
    return this.request("/cobranzas/registrar-multiple", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async registrarPagoAdelantado(payload: any) {
    return this.request("/cobranzas/pago-adelantado", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async anularCobranza(cobranzaId: number) {
    return this.request(`/cobranzas/${cobranzaId}/anular`, {
      method: "POST",
    })
  }

  async actualizarNumeroFacturaLote(payload: { cobranza_ids: number[]; numero_factura: string }) {
    return this.request("/cobranzas/actualizar-numero-factura", {
      method: "PATCH",
      body: JSON.stringify(payload),
    })
  }

  // CIERRE DE CAJA
  async getCierres() {
    return this.request("/cierre-caja")
  }

  async getUltimoCierre() {
    return this.request("/cierre-caja/ultimo")
  }

  async createCierre(payload: any) {
    return this.request("/cierre-caja", {
      method: "POST",
      body: JSON.stringify(payload),
    })
  }

  async getPlanilla(numeroPlanilla: number) {
    return this.request(`/cierre-caja/planilla/${numeroPlanilla}`)
  }

  async getCobranzasPendientesCierre() {
    return this.request("/cierre-caja/pendientes")
  }

  // CONFIGURACIÓN
  async getConfiguracionSistema() {
    return this.request("/configuracion/sistema")
  }

  async updateConfiguracionSistema(payload: any) {
    return this.request("/configuracion/sistema", {
      method: "PUT",
      body: JSON.stringify(payload),
    })
  }

  async ejecutarBackup(backupEnNube: boolean = false) {
    return this.request("/configuracion/backup", {
      method: "POST",
      body: JSON.stringify({ backup_en_nube: backupEnNube }),
    })
  }

  async restaurarBackup(archivo: File): Promise<any> {
    const formData = new FormData();
    formData.append('backup_file', archivo);
    
    const token = this.getAuthToken();
    const response = await fetch(`${API_BASE_URL}/configuracion/restore`, {
      method: "POST",
      headers: {
        'Authorization': `Bearer ${token}`,
      },
      body: formData,
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Error al restaurar backup');
    }

    return response.json();
  }

  async programarTareaBackup(): Promise<any> {
    return this.request("/configuracion/backup/programar-tarea", {
      method: "POST",
    });
  }

  async getEstadoTareaBackup(): Promise<any> {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const result = await invoke("get_estado_tarea_backup_windows");
      return result as any;
    } catch (_e) {
      // Sin Tauri o comando no disponible: usar API del backend
      return this.request("/configuracion/backup/estado-tarea");
    }
  }

  async editarTareaBackup(hora_backup: string, backup_automatico: string): Promise<any> {
    try {
      const { invoke } = await import("@tauri-apps/api/core");
      const result = await invoke("editar_tarea_backup_windows", {
        hora: hora_backup,
        frecuencia: backup_automatico,
      }) as { mensaje?: string; error?: string };
      if (result?.error) {
        throw new Error(result.error);
      }
      return result ?? { mensaje: "Horario actualizado correctamente" };
    } catch (e: any) {
      const msg = e?.message ?? e?.toString?.() ?? (typeof e === "string" ? e : JSON.stringify(e));
      if (DEBUG_NETWORK) {
        console.warn("[ApiService] editar_tarea_backup_windows:", e);
      }
      if (/permisos|actualizar|Windows|Hora|denied|Acceso|Error al/i.test(msg)) {
        throw new Error(msg);
      }
      return this.request("/configuracion/backup/editar-tarea", { method: "POST" });
    }
  }

  async getSiguienteNumeroFactura() {
    return this.request("/configuracion/numerador-factura/siguiente")
  }

  async actualizarNumeradorFactura(numeroFactura: string) {
    return this.request("/configuracion/numerador-factura/actualizar", {
      method: "POST",
      body: JSON.stringify({ numero_factura: numeroFactura }),
    })
  }

  async getSiguienteNumeroContrato() {
    return this.request("/configuracion/numerador-contrato/siguiente")
  }
}

export const apiService = new ApiService()
