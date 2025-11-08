// Servicio centralizado para comunicación con backend
// Este archivo contiene funciones preparadas para conectar con tu API

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

class ApiService {
  private getAuthToken(): string | null {
    try {
      const token = localStorage.getItem("auth_token");
      return token;
    } catch {
      return null;
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;

    const config: RequestInit = {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(this.getAuthToken() && {
          Authorization: `Bearer ${this.getAuthToken()}`,
        }),
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, config);

      if (response.status === 401) {
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
        window.location.href = "/login";
      }

      if (!response.ok) {
        const error = await response.json();
        throw new Error(
          error.error || `HTTP error! status: ${response.status}`
        );
      }

      return await response.json();
    } catch (error) {
      console.error("API Error:", error);
      throw error;
    }
  }

  // AUTENTICACIÓN
  async login(usuario: string, password: string) {
    return this.request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ usuario, password }),
    });
  }

  async getCurrentUser() {
    return this.request("/auth/me");
  }

  // ... (rest of service methods omitted for brevity in file copy)
}

export const apiService = new ApiService();
