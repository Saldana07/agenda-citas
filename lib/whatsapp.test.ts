import { describe, expect, it } from "vitest";
import { linkWhatsApp, mensajeConfirmacion, mensajeListaEspera } from "./whatsapp";

describe("WhatsApp", () => {
  it("arma el link wa.me con solo dígitos y el texto codificado", () => {
    const url = linkWhatsApp("+573001234567", "Hola & chao?");
    expect(url).toBe("https://wa.me/573001234567?text=Hola%20%26%20chao%3F");
  });

  it("el mensaje incluye los datos de la cita y el link de gestión", () => {
    const m = mensajeConfirmacion({
      clienteNombre: "Laura",
      negocioNombre: "Barbería Demo",
      servicioNombre: "Corte",
      profesionalNombre: "Andrés",
      fechaHoraTexto: "lunes 7 de enero, 9:00 a. m.",
      direccion: "Calle 10",
      linkGestion: "https://app/reserva/abc",
    });
    expect(m).toContain("Laura");
    expect(m).toContain("Corte con Andrés");
    expect(m).toContain("https://app/reserva/abc");
  });
});

describe("mensajeListaEspera", () => {
  it("incluye el servicio, el día y el enlace para reservar", () => {
    const m = mensajeListaEspera({
      clienteNombre: "Laura",
      negocioNombre: "Barbería Demo",
      servicioNombre: "Corte de cabello",
      fechaTexto: "lunes 14 de diciembre",
      link: "https://agenda.test/espera/abc",
    });
    expect(m).toContain("Corte de cabello");
    expect(m).toContain("lunes 14 de diciembre");
    expect(m).toContain("https://agenda.test/espera/abc");
  });
});
