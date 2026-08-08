import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Regresión: la inicialización del logger en Tauri encadenaba
// initializeTauriLogging() -> writeToFile() -> initializeTauriLogging() de forma
// infinita porque `initialized` se marcaba en `true` recién después de escribir
// el primer log. Cada vuelta disparaba invokes reales de Tauri
// (plugin:fs|create_dir, path|join, path|resolve_directory) sin parar, saturando
// el canal de IPC y colgando la app. Estos tests aseguran que la inicialización
// ocurre una sola vez.

const invokeMock = vi.fn()

vi.mock('@tauri-apps/api/path', () => ({
  resourceDir: vi.fn().mockResolvedValue('C:/resource'),
  appDir: vi.fn().mockResolvedValue('C:/app'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
}))

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}))

async function flushMicrotasks(times = 6) {
  for (let i = 0; i < times; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

describe('logger (entorno Tauri)', () => {
  beforeEach(() => {
    vi.resetModules()
    invokeMock.mockReset()
    invokeMock.mockResolvedValue(undefined)
    ;(window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__ = {}
  })

  afterEach(() => {
    delete (window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__
  })

  it('inicializa una sola vez el directorio de logs (no entra en loop de invokes)', async () => {
    await import('./logger')
    await flushMicrotasks()

    const createDirCalls = invokeMock.mock.calls.filter(([cmd]) => cmd === 'plugin:fs|create_dir')
    expect(createDirCalls.length).toBe(1)
  })

  it('registrar un log después de inicializar no vuelve a resolver el directorio', async () => {
    const { logger } = await import('./logger')
    await flushMicrotasks()
    invokeMock.mockClear()

    logger.info('mensaje de prueba')
    await flushMicrotasks()

    const createDirCalls = invokeMock.mock.calls.filter(([cmd]) => cmd === 'plugin:fs|create_dir')
    expect(createDirCalls.length).toBe(0)
    const writeCalls = invokeMock.mock.calls.filter(([cmd]) => cmd === 'plugin:fs|write_text_file')
    expect(writeCalls.length).toBeGreaterThan(0)
  })

  it('varios logs disparados en simultáneo no re-inicializan concurrentemente', async () => {
    const { logger } = await import('./logger')
    // No esperar a que termine la inicialización inicial: forzar la carrera.
    logger.info('a')
    logger.warn('b')
    logger.error('c')
    await flushMicrotasks(10)

    const createDirCalls = invokeMock.mock.calls.filter(([cmd]) => cmd === 'plugin:fs|create_dir')
    expect(createDirCalls.length).toBe(1)
  })
})

describe('logger (entorno web, sin Tauri)', () => {
  beforeEach(() => {
    vi.resetModules()
    invokeMock.mockReset()
  })

  it('no invoca APIs de Tauri fuera de un contexto Tauri', async () => {
    const { logger } = await import('./logger')
    logger.info('mensaje en navegador')
    await flushMicrotasks()

    expect(invokeMock).not.toHaveBeenCalled()
    await expect(logger.getLogFilePath()).resolves.toBeNull()
  })
})
