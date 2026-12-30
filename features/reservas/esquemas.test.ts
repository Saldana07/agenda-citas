import { describe, expect, it } from "vitest";
import { reservaSchema } from "./esquemas";

const valida = {
  slug: "barberia-demo",
  servicioId: "44444444-4444-4444-8444-444444444401",
  profesionalId: null,
  inicio: "2030-01-07T14:00:00.000Z",
  nombre: " Laura Pérez ",
  telefono: "300 123 4567",
  email: "",
  notas: "",
  aceptaDatos: true,
  turnstileToken: "XXXX.DUMMY.TOKEN",
};

describe("reservaSchema", () => {
  it("normaliza teléfono y campos opcionales", () => {
    const r = reservaSchema.parse(valida);
    expect(r.telefono).toBe("+573001234567");
    expect(r.nombre).toBe("Laura Pérez");
    expect(r.email).toBeNull();
    expect(r.notas).toBeNull();
  });

  it("descarta precio, duración y fin enviados por el cliente", () => {
    const r = reservaSchema.parse({
      ...valida,
      precio_cop: 1,
      precioCop: 1,
      fin: "2030-01-07T23:00:00Z",
      duracion_min: 1,
    });
    expect(r).not.toHaveProperty("precio_cop");
    expect(r).not.toHaveProperty("precioCop");
    expect(r).not.toHaveProperty("fin");
    expect(r).not.toHaveProperty("duracion_min");
  });

  it("exige la autorización de tratamiento de datos", () => {
    expect(reservaSchema.safeParse({ ...valida, aceptaDatos: false }).success).toBe(false);
  });

  it("rechaza teléfonos, correos e IDs inválidos", () => {
    expect(reservaSchema.safeParse({ ...valida, telefono: "123" }).success).toBe(false);
    expect(reservaSchema.safeParse({ ...valida, email: "no-es-correo" }).success).toBe(false);
    expect(reservaSchema.safeParse({ ...valida, servicioId: "1 or 1=1" }).success).toBe(false);
    expect(reservaSchema.safeParse({ ...valida, inicio: "mañana" }).success).toBe(false);
  });

  it("exige el token de Turnstile", () => {
    expect(reservaSchema.safeParse({ ...valida, turnstileToken: "" }).success).toBe(false);
  });
});
