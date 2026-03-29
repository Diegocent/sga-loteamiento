import { describe, expect, it } from "vitest";

const pageModules = import.meta.glob("./pages/**/*.tsx");
const componentModules = import.meta.glob("./components/**/*.tsx");

describe("smoke: importacion de componentes y pantallas", () => {
  it("importa todos los modulos TSX sin errores de runtime en carga", async () => {
    const loaders = [...Object.values(pageModules), ...Object.values(componentModules)];

    expect(loaders.length).toBeGreaterThan(0);

    const mods = await Promise.all(loaders.map((load) => load()));
    for (const mod of mods) {
      expect(mod).toBeTruthy();
    }
  }, 240000);
});
