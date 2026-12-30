import { describe, expect, it } from "vitest";
import { enmascararTelefono, formatearTelefono, normalizarTelefono } from "./telefono";

describe("normalizarTelefono", () => {
  it("normaliza celulares colombianos a E.164", () => {
    expect(normalizarTelefono("300 123 4567")).toBe("+573001234567");
    expect(normalizarTelefono("(300) 123-4567")).toBe("+573001234567");
    expect(normalizarTelefono("+57 300 123 4567")).toBe("+573001234567");
    expect(normalizarTelefono("573001234567")).toBe("+573001234567");
  });
  it("acepta números internacionales con prefijo", () => {
    expect(normalizarTelefono("+1 202 555 0143")).toBe("+12025550143");
  });
  it("rechaza números inválidos", () => {
    expect(normalizarTelefono("")).toBeNull();
    expect(normalizarTelefono("123")).toBeNull();
    expect(normalizarTelefono("hola")).toBeNull();
    expect(normalizarTelefono("9".repeat(40))).toBeNull();
  });
});

describe("formato y máscara", () => {
  it("formatea para mostrar", () => {
    expect(formatearTelefono("+573001234567")).toBe("+57 300 1234567");
  });
  it("enmascara para logs", () => {
    expect(enmascararTelefono("+573001234567")).toBe("+57******4567");
  });
});
