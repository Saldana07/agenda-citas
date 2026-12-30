import { describe, expect, it } from "vitest";
import { Constants } from "./database.types";
import { TIPOS_DISPONIBLES, TIPOS_NEGOCIO, tipoNegocioSchema } from "./tipos-negocio";

describe("tipos de negocio", () => {
  it("el catálogo cubre todos los valores del enum de la base de datos", () => {
    expect(TIPOS_NEGOCIO.map((t) => t.valor).sort()).toEqual([...Constants.public.Enums.tipo_negocio].sort());
  });

  it("los disponibles del catálogo coinciden con los que acepta el esquema", () => {
    expect(TIPOS_NEGOCIO.filter((t) => t.disponible).map((t) => t.valor)).toEqual([...TIPOS_DISPONIBLES]);
  });

  it("rechaza tipos sin vista todavía", () => {
    expect(tipoNegocioSchema.safeParse("salon_belleza").success).toBe(true);
    expect(tipoNegocioSchema.safeParse("spa").success).toBe(false);
    expect(tipoNegocioSchema.safeParse(undefined).success).toBe(false);
  });
});
