import { describe, expect, it } from "vitest";
import { esFormatoTokenValido, generarToken, hashesIguales, hashToken } from "./tokens";

describe("tokens de gestión", () => {
  it("genera 32 bytes aleatorios en base64url", () => {
    const t = generarToken();
    expect(Buffer.from(t, "base64url")).toHaveLength(32);
    expect(esFormatoTokenValido(t)).toBe(true);
  });

  it("no repite tokens", () => {
    const set = new Set(Array.from({ length: 500 }, generarToken));
    expect(set.size).toBe(500);
  });

  it("el hash es SHA-256 hex (64 caracteres) y determinista", () => {
    const t = generarToken();
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t)).toBe(hashToken(t));
    expect(hashToken(t)).not.toContain(t);
  });

  it("coincide con el vector conocido de SHA-256", () => {
    expect(hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  it("rechaza formatos inválidos", () => {
    expect(esFormatoTokenValido("")).toBe(false);
    expect(esFormatoTokenValido("corto")).toBe(false);
    expect(esFormatoTokenValido("a".repeat(43) + "/")).toBe(false);
    expect(esFormatoTokenValido("../../etc/passwd")).toBe(false);
  });

  it("compara hashes en tiempo constante", () => {
    const h = hashToken("x");
    expect(hashesIguales(h, hashToken("x"))).toBe(true);
    expect(hashesIguales(h, hashToken("y"))).toBe(false);
    expect(hashesIguales(h, "")).toBe(false);
  });
});
