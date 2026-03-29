/**
 * Mensaje legible a partir de errores del backend.
 * - ApiService (fetch) adjunta el cuerpo en `error.body` y el mensaje en `error.message`.
 * - Compatibilidad con errores estilo axios: `error.response.data`.
 */
export function getApiErrorMessage(error: unknown, fallback = "Error desconocido"): string {
  if (error == null) return fallback

  const e = error as Record<string, unknown> & { message?: string }

  // Axios / wrappers legacy
  const resp = e.response as Record<string, unknown> | undefined
  const respData = resp?.data
  if (respData && typeof respData === "object") {
    const d = respData as Record<string, unknown>
    const fromErr = pickString(d.error) || pickString(d.message)
    if (fromErr) return fromErr
    const fromFieldErrors = flattenFieldErrors(d.errors)
    if (fromFieldErrors) return fromFieldErrors
  }

  // ApiService: err.body en el Error lanzado
  const body = e.body
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>
    const fromErr = pickString(b.error) || pickString(b.message)
    if (fromErr) return fromErr
    const fromFieldErrors = flattenFieldErrors(b.errors)
    if (fromFieldErrors) return fromFieldErrors
  }

  if (typeof e.message === "string" && e.message.trim()) return e.message.trim()
  if (typeof error === "string" && error.trim()) return error.trim()

  return fallback
}

function pickString(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null
}

function flattenFieldErrors(errors: unknown): string | null {
  if (!errors || typeof errors !== "object") return null
  const parts: string[] = []
  for (const v of Object.values(errors as Record<string, unknown>)) {
    if (Array.isArray(v)) {
      parts.push(...v.map((x) => String(x)).filter(Boolean))
    } else if (v != null) {
      parts.push(String(v))
    }
  }
  const joined = parts.join("; ").trim()
  return joined || null
}
