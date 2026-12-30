import { describe, expect, it } from "vitest";
import { clienteSchema, limpiarBusqueda } from "./esquemas";

describe("clientes", () => {
  it("la búsqueda no permite inyectar sintaxis de filtros de PostgREST", () => {
    expect(limpiarBusqueda("ana),id.eq.1,(x")).toBe("anaid.eq.1x");
    expect(limpiarBusqueda("María José")).toBe("María José");
    expect(limpiarBusqueda("%_*")).toBe("");
  });
  it("normaliza teléfono y opcionales", () => {
    const r = clienteSchema.parse({
      nombre: "Ana",
      telefono: "3001234567",
      email: "",
      notas: "",
      alergias: "",
    });
    expect(r).toEqual({ nombre: "Ana", telefono: "+573001234567", email: null, notas: null, alergias: null });
  });
});
