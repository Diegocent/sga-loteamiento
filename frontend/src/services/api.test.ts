import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Regresión: tras actualizar Flask-JWT-Extended/PyJWT, un token viejo persistido en
// localStorage (con el claim "sub" en formato numérico) es rechazado por el backend
// con 401/422 y body {"msg": "..."} (formato propio de Flask-JWT-Extended). Antes,
// ApiService solo desloguéaba en 401; un 422 con ese body dejaba el token inválido
// pegado, repitiendo el error en cada consulta. Estos tests cubren que ambos casos
// fuerzan logout, y que un 422 de validación propio de la app (sin "msg") no lo hace.

const logoutMock = vi.fn()

vi.mock('@/store/authStore', () => ({
  useAuthStore: {
    getState: () => ({ logout: logoutMock }),
  },
}))

function mockFetchOnce(status: number, body: unknown) {
  global.fetch = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => 'application/json' },
    json: async () => body,
  }) as unknown as typeof fetch
}

describe('ApiService - sesión inválida (token JWT rechazado por el backend)', () => {
  beforeEach(() => {
    logoutMock.mockReset()
    localStorage.setItem('auth_token', 'token-viejo')
  })

  afterEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('desloguea ante 401 con body {msg} propio de Flask-JWT-Extended', async () => {
    const { apiService } = await import('./api')
    mockFetchOnce(401, { msg: 'Token has expired' })

    await expect(apiService.getVentas()).rejects.toThrow()
    expect(logoutMock).toHaveBeenCalledTimes(1)
  })

  it('desloguea ante 422 con body {msg} (ej: "Subject must be a string")', async () => {
    const { apiService } = await import('./api')
    mockFetchOnce(422, { msg: 'Subject must be a string' })

    await expect(apiService.getVentas()).rejects.toThrow()
    expect(logoutMock).toHaveBeenCalledTimes(1)
  })

  it('NO desloguea ante un 422 de validación propio de la app (sin "msg")', async () => {
    const { apiService } = await import('./api')
    mockFetchOnce(422, { error: 'El campo lote_id es requerido' })

    await expect(apiService.getVentas()).rejects.toThrow('El campo lote_id es requerido')
    expect(logoutMock).not.toHaveBeenCalled()
  })

  it('NO desloguea ante un 400 de validación con "errors" por campo', async () => {
    const { apiService } = await import('./api')
    mockFetchOnce(400, { errors: { cliente_id: ['obligatorio'] } })

    await expect(apiService.getVentas()).rejects.toThrow('obligatorio')
    expect(logoutMock).not.toHaveBeenCalled()
  })
})
