import { describe, expect, it } from "vitest";
import { destinoSeguro } from "./redireccion";

describe("destinoSeguro", () => {
  it("acepta rutas relativas internas", () => {
    expect(destinoSeguro("/panel/agenda?dia=2030-01-07")).toBe("/panel/agenda?dia=2030-01-07");
    expect(destinoSeguro("/invitacion/abc")).toBe("/invitacion/abc");
  });
  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "\\\\evil.com",
    "javascript:alert(1)",
    "/%0d%0aSet-Cookie:x",
    "/panel\u0000",
    "",
    null,
    undefined,
  ])("rechaza %s", (valor) => {
    expect(destinoSeguro(valor as string)).toBe("/panel");
  });
});
