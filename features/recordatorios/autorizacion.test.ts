import { describe, expect, it } from "vitest";
import { cronAutorizado, ventanaRecordatorios } from "./autorizacion";

const SECRETO = "s".repeat(40);

describe("cronAutorizado", () => {
  it("acepta el bearer correcto", () => {
    expect(cronAutorizado(`Bearer ${SECRETO}`, SECRETO)).toBe(true);
  });
  it.each([null, "", SECRETO, `Bearer ${SECRETO}x`, `bearer ${SECRETO}`, "Bearer "])("rechaza %s", (h) => {
    expect(cronAutorizado(h, SECRETO)).toBe(false);
  });
  it("rechaza si no hay secreto configurado", () => {
    expect(cronAutorizado("Bearer ", "")).toBe(false);
  });
});

describe("ventanaRecordatorios", () => {
  it("cubre de +2 h a +24 h", () => {
    const ahora = new Date("2026-12-11T15:00:00Z");
    const { desde, hasta } = ventanaRecordatorios(ahora);
    expect(desde.toISOString()).toBe("2026-12-11T17:00:00.000Z");
    expect(hasta.toISOString()).toBe("2026-12-12T15:00:00.000Z");
  });
});
