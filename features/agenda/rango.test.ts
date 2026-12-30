import { describe, expect, it } from "vitest";
import { rangoAgenda } from "./rango";

const TZ = "America/Bogota";

describe("rangoAgenda", () => {
  it("vista día: de medianoche a medianoche en hora del negocio", () => {
    const r = rangoAgenda("dia", "2030-01-07", TZ);
    expect(r.desde.toISOString()).toBe("2030-01-07T05:00:00.000Z");
    expect(r.hasta.toISOString()).toBe("2030-01-08T05:00:00.000Z");
    expect(r.anterior).toBe("2030-01-06");
    expect(r.siguiente).toBe("2030-01-08");
  });

  it("vista semana: de lunes a domingo", () => {
    const r = rangoAgenda("semana", "2030-01-10", TZ); // jueves
    expect(r.dias[0]).toBe("2030-01-07");
    expect(r.dias[6]).toBe("2030-01-13");
    expect(r.hasta.toISOString()).toBe("2030-01-14T05:00:00.000Z");
  });

  it("un domingo pertenece a la semana que empezó el lunes anterior", () => {
    expect(rangoAgenda("semana", "2030-01-13", TZ).dias[0]).toBe("2030-01-07");
  });

  it("fecha inválida o ausente usa hoy en la zona del negocio", () => {
    const ahora = new Date("2030-01-08T03:00:00Z"); // aún 7 de enero en Bogotá
    expect(rangoAgenda("dia", "basura", TZ, ahora).fecha).toBe("2030-01-07");
    expect(rangoAgenda(undefined, undefined, TZ, ahora).vista).toBe("dia");
  });
});
