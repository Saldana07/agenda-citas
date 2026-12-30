import { describe, expect, it } from "vitest";
import { formatearDuracion, fechaEnZona, sumarDias } from "./fechas";

describe("formatearDuracion", () => {
  it.each([
    [20, "20 min"],
    [60, "1 h"],
    [90, "1 h 30 min"],
    [125, "2 h 5 min"],
  ])("%i → %s", (min, texto) => {
    expect(formatearDuracion(min)).toBe(texto);
  });
});

describe("fechas de calendario", () => {
  it("suma días cruzando meses y años", () => {
    expect(sumarDias("2026-12-30", 3)).toBe("2027-01-02");
    expect(sumarDias("2026-12-14", -7)).toBe("2026-12-07");
  });

  it("la fecha local depende de la zona horaria", () => {
    const instante = new Date("2026-12-12T03:00:00Z");
    expect(fechaEnZona(instante, "America/Bogota")).toBe("2026-12-11");
    expect(fechaEnZona(instante, "UTC")).toBe("2026-12-12");
  });
});
