// Servicio centralizado para comunicación con backend
// Este archivo contiene funciones preparadas para conectar con tu API

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000/api"

class ApiService {
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`

    const config: RequestInit = {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    }

    try {
      const response = await fetch(url, config)

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      return await response.json()
    } catch (error) {
      console.error("API Error:", error)
      throw error
    }
  }

  // Fracciones
  async getFracciones() {
    return this.request("/fracciones")
  }

  async getFraccion(id: string) {
    return this.request(`/fracciones/${id}`)
  }

  async createFraccion(data: any) {
    return this.request("/fracciones", {
      method: "POST",
      body: JSON.stringify(data),
    })
  }

  async updateFraccion(id: string, data: any) {
    return this.request(`/fracciones/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    })
  }

  async deleteFraccion(id: string) {
    return this.request(`/fracciones/${id}`, {
      method: "DELETE",
    })
  }

  // Lotes
  async getLotes(fraccionId?: string) {
    const query = fraccionId ? `?fraccionId=${fraccionId}` : ""
    return this.request(`/lotes${query}`)
  }

  async getLote(id: string) {
    return this.request(`/lotes/${id}`)
  }

  async createLote(data: any) {
    return this.request("/lotes", {
      method: "POST",
      body: JSON.stringify(data),
    })
  }

  async updateLote(id: string, data: any) {
    return this.request(`/lotes/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    })
  }

  // Clientes
  async getClientes() {
    return this.request("/clientes")
  }

  async getCliente(id: string) {
    return this.request(`/clientes/${id}`)
  }

  async createCliente(data: any) {
    return this.request("/clientes", {
      method: "POST",
      body: JSON.stringify(data),
    })
  }

  async updateCliente(id: string, data: any) {
    return this.request(`/clientes/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    })
  }

  // Vendedores
  async getVendedores() {
    return this.request("/vendedores")
  }

  async createVendedor(data: any) {
    return this.request("/vendedores", {
      method: "POST",
      body: JSON.stringify(data),
    })
  }

  // Ventas
  async getVentas() {
    return this.request("/ventas")
  }

  async getVenta(id: string) {
    return this.request(`/ventas/${id}`)
  }

  async createVenta(data: any) {
    return this.request("/ventas", {
      method: "POST",
      body: JSON.stringify(data),
    })
  }

  async updateVenta(id: string, data: any) {
    return this.request(`/ventas/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    })
  }

  // Cuotas
  async getCuotas(ventaId: string) {
    return this.request(`/cuotas?ventaId=${ventaId}`)
  }

  async getCuotasPendientes(clienteId: string, fechaLimite?: string) {
    const query = fechaLimite ? `&fechaLimite=${fechaLimite}` : ""
    return this.request(`/cuotas/pendientes?clienteId=${clienteId}${query}`)
  }

  // Pagos
  async createPago(data: any) {
    return this.request("/pagos", {
      method: "POST",
      body: JSON.stringify(data),
    })
  }

  async getPagos(ventaId?: string) {
    const query = ventaId ? `?ventaId=${ventaId}` : ""
    return this.request(`/pagos${query}`)
  }

  // Reportes
  async getEstadoCuenta(clienteId: string) {
    return this.request(`/reportes/estado-cuenta/${clienteId}`)
  }

  async getClientesReclamo(params: any) {
    const query = new URLSearchParams(params).toString()
    return this.request(`/reportes/clientes-reclamo?${query}`)
  }

  async getComisionVendedores(params: any) {
    const query = new URLSearchParams(params).toString()
    return this.request(`/reportes/comision-vendedores?${query}`)
  }

  // Configuración
  async getConfiguracion() {
    return this.request("/configuracion")
  }

  async updateConfiguracion(data: any) {
    return this.request("/configuracion", {
      method: "PUT",
      body: JSON.stringify(data),
    })
  }

  async ejecutarBackup() {
    return this.request("/configuracion/backup", {
      method: "POST",
    })
  }
}

export const apiService = new ApiService()
