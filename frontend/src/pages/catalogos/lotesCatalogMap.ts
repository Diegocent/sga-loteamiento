/** API devuelve ultimo_propietario; la grilla usa ultimoPropietario */
export function mapLotesFromApi(raw: any[] | null | undefined): any[] {
  return (raw || []).map((l) => {
    const u = l.ultimo_propietario ?? l.ultimoPropietario;
    const ultimoPropietario =
      u != null && String(u).trim() !== "" ? String(u).trim() : undefined;
    return { ...l, ultimoPropietario };
  });
}

/**
 * Desenvuelve GET /catalogos/lotes hasta obtener T[] (fetch puro, axios, o doble { data }).
 */
export function asLotesArrayFromApi(resp: unknown): any[] {
  let cur: unknown = resp;
  for (let depth = 0; depth < 6 && cur != null; depth++) {
    if (Array.isArray(cur)) return cur;
    if (typeof cur !== "object") break;
    const o = cur as Record<string, unknown>;
    if (Array.isArray(o.lotes)) return o.lotes as any[];
    if ("data" in o && o.data !== undefined) {
      cur = o.data;
      continue;
    }
    break;
  }
  return [];
}
