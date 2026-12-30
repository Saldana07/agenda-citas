import { describe, expect, it } from "vitest";
import { tomarTurnoSchema, unirseSchema } from "./esquemas";

const base = {
  slug: "barberia-demo",
  servicioId: "44444444-4444-4444-8444-444444444401",
  profesionalId: null,
  fecha: "2030-01-07",
  franja: "manana",
  nombre: "Laura Martínez",
  telefono: "300 123 4567",
  email: "",
  aceptaDatos: true,
  turnstileToken: "x",
};

describe("unirseSchema", () => {
  it("acepta una solicitud válida y normaliza teléfono y correo vacío", () => {
    const r = unirseSchema.safeParse(base);
    expect(r.success).toBe(true);
    expect(r.data?.telefono).toBe("+573001234567");
    expect(r.data?.email).toBeNull();
  });

  it.each([
    [{ aceptaDatos: false }, "sin autorización de datos"],
    [{ franja: "noche" }, "franja desconocida"],
    [{ fecha: "2030-02-30" }, "fecha inexistente"],
    [{ telefono: "123" }, "celular inválido"],
  ])("rechaza %j (%s)", (cambio, _motivo) => {
    expect(unirseSchema.safeParse({ ...base, ...cambio }).success).toBe(false);
  });
});

describe("tomarTurnoSchema", () => {
  it("exige un token con formato válido y una hora ISO", () => {
    const token = "A".repeat(43);
    expect(tomarTurnoSchema.safeParse({ token, inicio: "2030-01-07T15:00:00.000Z" }).success).toBe(true);
    expect(tomarTurnoSchema.safeParse({ token: "corto", inicio: "2030-01-07T15:00:00.000Z" }).success).toBe(
      false,
    );
  });
});
