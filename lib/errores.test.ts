import { describe, expect, it } from "vitest";
import { MENSAJE_GENERICO, mensajeDeError } from "./errores";

describe("mensajeDeError", () => {
  it("traduce el cruce de citas del constraint a un mensaje amable", () => {
    expect(
      mensajeDeError({ code: "23P01", message: "conflicting key value violates exclusion constraint" }),
    ).toBe("Ese horario acaba de ser reservado, elige otro.");
    expect(mensajeDeError({ code: "P0001", message: "horario_no_disponible" })).toBe(
      "Ese horario acaba de ser reservado, elige otro.",
    );
  });
  it("no filtra mensajes internos", () => {
    expect(mensajeDeError({ code: "XX000", message: "relation secret does not exist" })).toBe(
      MENSAJE_GENERICO,
    );
    expect(mensajeDeError(null)).toBe(MENSAJE_GENERICO);
  });
});
