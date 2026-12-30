import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { limpiarEventoSentry } from "./sentry-scrub";

describe("limpiarEventoSentry", () => {
  it("quita cookies, cuerpo, query, email, teléfono y tokens", () => {
    const evento = {
      type: undefined,
      message: "Fallo al reservar para ana@correo.com +573001234567",
      request: {
        url: "https://app.co/reserva/AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdefg?x=1",
        cookies: { "sb-access-token": "secreto" },
        data: { p_telefono: "+573001234567" },
        query_string: "email=ana@correo.com",
        headers: { cookie: "a=b", authorization: "Bearer x", "user-agent": "UA" },
      },
      user: { id: "u1", email: "ana@correo.com", ip_address: "1.2.3.4" },
      extra: { telefono: "+573001234567", ok: "si" },
      exception: { values: [{ value: "duplicate key (telefono)=(+573001234567)" }] },
    } as unknown as ErrorEvent;

    const limpio = JSON.stringify(limpiarEventoSentry(evento));
    expect(limpio).not.toContain("ana@correo.com");
    expect(limpio).not.toContain("3001234567");
    expect(limpio).not.toContain("secreto");
    expect(limpio).not.toContain("Bearer");
    expect(limpio).not.toContain("1.2.3.4");
    expect(limpio).not.toContain("AbCdEfGhIjKlMnOpQrStUvWxYz");
    expect(limpio).toContain("UA");
  });
});
