import { describe, expect, it } from "vitest";
import { crearSlug, esSlugValido } from "./slug";

describe("slug", () => {
  it("quita tildes, eñes y símbolos", () => {
    expect(crearSlug("Barbería El Señor & Co.")).toBe("barberia-el-senor-co");
    expect(crearSlug("  --Spa  Zen--  ")).toBe("spa-zen");
  });
  it("valida formato y palabras reservadas", () => {
    expect(esSlugValido("barberia-demo")).toBe(true);
    expect(esSlugValido("panel")).toBe(false);
    expect(esSlugValido("espera")).toBe(false);
    expect(esSlugValido("ab")).toBe(false);
    expect(esSlugValido("con espacio")).toBe(false);
    expect(esSlugValido("-inicio")).toBe(false);
  });
});
