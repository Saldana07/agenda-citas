import { describe, expect, it } from "vitest";
import { contrasenaSchema, registroSchema } from "./esquemas";

describe("esquemas de auth", () => {
  it("exige contraseña fuerte", () => {
    expect(contrasenaSchema.safeParse("corta").success).toBe(false);
    expect(contrasenaSchema.safeParse("sinmayusculas123").success).toBe(false);
    expect(contrasenaSchema.safeParse("SinNumerosAqui").success).toBe(false);
    expect(contrasenaSchema.safeParse("Valida12345").success).toBe(true);
  });
  it("normaliza el email y verifica la confirmación", () => {
    const r = registroSchema.safeParse({
      email: "  Dueno@Ejemplo.COM ",
      contrasena: "Valida12345",
      confirmacion: "Valida12345",
    });
    expect(r.success && r.data.email).toBe("dueno@ejemplo.com");
    expect(
      registroSchema.safeParse({ email: "a@b.co", contrasena: "Valida12345", confirmacion: "Otra12345A" })
        .success,
    ).toBe(false);
  });
});
