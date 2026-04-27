import { describe, expect, it } from "vitest";
import { asLotesArrayFromApi, mapLotesFromApi } from "./lotesCatalogMap";

describe("asLotesArrayFromApi", () => {
  it("acepta arreglo plano del fetch", () => {
    const rows = [{ id: 1, ultimo_propietario: "Ana Paz" }];
    expect(asLotesArrayFromApi(rows)).toEqual(rows);
  });

  it("desenvuelve { data: [...] }", () => {
    const rows = [{ id: 2, ultimo_propietario: "Bob" }];
    expect(asLotesArrayFromApi({ data: rows })).toEqual(rows);
  });

  it("desenvuelve doble anidación data.data", () => {
    const rows = [{ id: 3, ultimo_propietario: "Cecilia" }];
    expect(asLotesArrayFromApi({ data: { data: rows } })).toEqual(rows);
  });
});

describe("mapLotesFromApi", () => {
  it("copia ultimo_propietario a ultimoPropietario", () => {
    const out = mapLotesFromApi([
      { id: 1, ultimo_propietario: "María López" },
    ] as any[]);
    expect(out[0].ultimoPropietario).toBe("María López");
  });
});
