/**
 * Links wa.me con el mensaje ya escrito (no se usa la API de WhatsApp).
 * https://faq.whatsapp.com/5913398998672934
 */
export function linkWhatsApp(telefonoE164: string, mensaje: string): string {
  const digitos = telefonoE164.replace(/\D/g, "");
  return `https://wa.me/${digitos}?text=${encodeURIComponent(mensaje)}`;
}

export interface DatosMensajeConfirmacion {
  clienteNombre: string;
  negocioNombre: string;
  servicioNombre: string;
  profesionalNombre: string;
  fechaHoraTexto: string;
  direccion?: string | null;
  linkGestion?: string | null;
}

export function mensajeConfirmacion(d: DatosMensajeConfirmacion): string {
  const lineas = [
    `Hola ${d.clienteNombre} 👋`,
    `Tu cita en ${d.negocioNombre} está agendada:`,
    `• ${d.servicioNombre} con ${d.profesionalNombre}`,
    `• ${d.fechaHoraTexto}`,
  ];
  if (d.direccion) lineas.push(`• ${d.direccion}`);
  if (d.linkGestion) lineas.push("", `Para cancelar o reprogramar: ${d.linkGestion}`);
  lineas.push("", "¡Te esperamos!");
  return lineas.join("\n");
}

export interface DatosMensajeListaEspera {
  clienteNombre: string;
  negocioNombre: string;
  servicioNombre: string;
  fechaTexto: string;
  link: string;
}

/** Aviso de turno liberado para alguien de la lista de espera. */
export function mensajeListaEspera(d: DatosMensajeListaEspera): string {
  return [
    `Hola ${d.clienteNombre} 👋`,
    `Se liberó un turno en ${d.negocioNombre} para ${d.servicioNombre} el ${d.fechaTexto}.`,
    "",
    `Si lo quieres, resérvalo aquí (el primero que confirme se queda con él): ${d.link}`,
  ].join("\n");
}
