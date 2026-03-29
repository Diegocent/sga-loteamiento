import { describe, expect, it } from "vitest";
import { numeroALetras, numeroALetrasGuaranies } from "./numberToWords";

describe("numberToWords", () => {
  it("convierte cero y números simples", () => {
    expect(numeroALetras(0)).toBe("cero");
    expect(numeroALetras(15)).toBe("quince");
    expect(numeroALetras(21)).toBe("veinte y uno");
  });

  it("convierte millones en singular y plural", () => {
    expect(numeroALetras(1_000_000)).toBe("un millón");
    expect(numeroALetras(2_000_000)).toBe("dos millones");
  });

  it("agrega sufijo de guaraníes correctamente", () => {
    expect(numeroALetrasGuaranies(500)).toBe("Quinientos guaraníes");
    expect(numeroALetrasGuaranies(1_000_000)).toBe("Un millón de guaraníes");
  });
});
