import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { limitadorEnMemoria } = await import("./rate-limit");

describe("limitadorEnMemoria", () => {
  it("permite N peticiones por ventana y luego bloquea", async () => {
    let t = 0;
    const rl = limitadorEnMemoria(2, 1000, () => t);
    expect((await rl.limit("a")).success).toBe(true);
    expect((await rl.limit("a")).success).toBe(true);
    expect((await rl.limit("a")).success).toBe(false);
    expect((await rl.limit("b")).success).toBe(true);
    t = 1000;
    expect((await rl.limit("a")).success).toBe(true);
  });
});
