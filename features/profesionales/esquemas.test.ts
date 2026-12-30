import { describe, expect, it } from "vitest";
import { bloqueoSchema, profesionalSchema } from "./esquemas";

describe("esquemas de profesionales", () => {
  it("bloqueo: fin posterior al inicio", () => {
    expect(
      bloqueoSchema.safeParse({ inicio: "2030-01-07T12:00", fin: "2030-01-07T13:00", motivo: "Almuerzo" })
        .success,
    ).toBe(true);
    expect(
      bloqueoSchema.safeParse({ inicio: "2030-01-07T13:00", fin: "2030-01-07T12:00", motivo: "" }).success,
    ).toBe(false);
  });
  it("miembro vacío = sin vincular", () => {
    const r = profesionalSchema.parse({ nombre: "Ana", bio: "", activo: true, miembroId: "" });
    expect(r.miembroId).toBeNull();
    expect(r.bio).toBeNull();
  });
});
