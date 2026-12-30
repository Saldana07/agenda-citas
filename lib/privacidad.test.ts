import { describe, expect, it } from "vitest";
import { limpiarDatos, limpiarTexto } from "./privacidad";

describe("limpieza de datos personales", () => {
  it("elimina emails, teléfonos y tokens de textos", () => {
    const t = limpiarTexto(
      "Cita de ana@correo.com tel +57 300 123 4567 en /reserva/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg",
    );
    expect(t).not.toContain("ana@correo.com");
    expect(t).not.toContain("300 123 4567");
    expect(t).toContain("/reserva/[token]");
  });

  it("redacta claves sensibles en objetos anidados", () => {
    const d = limpiarDatos({
      cita: { telefono: "+573001234567", estado: "pendiente", cliente: { email: "a@b.co" } },
    });
    expect(d).toEqual({
      cita: { telefono: "[redactado]", estado: "pendiente", cliente: { email: "[redactado]" } },
    });
  });

  it("no altera UUIDs ni fechas", () => {
    const uuid = "70000000-0000-4000-8000-000000000001";
    expect(limpiarTexto(uuid)).toBe(uuid);
    expect(limpiarTexto("2030-01-07T15:00:00Z")).toBe("2030-01-07T15:00:00Z");
  });
});
