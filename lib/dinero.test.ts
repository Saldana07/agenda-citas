import { describe, expect, it } from "vitest";
import { formatearCOP } from "./dinero";

describe("formatearCOP", () => {
  it("usa separador de miles con punto y sin decimales", () => {
    expect(formatearCOP(25000).replace(/\s/g, " ")).toBe("$ 25.000");
    expect(formatearCOP(0).replace(/\s/g, " ")).toBe("$ 0");
  });
});
