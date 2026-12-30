import { createHash, timingSafeEqual } from "node:crypto";

/**
 * Compara el header `Authorization: Bearer <CRON_SECRET>` en tiempo constante.
 * Se comparan los SHA-256 para que la longitud del secreto no se filtre.
 */
export function cronAutorizado(header: string | null, secreto: string): boolean {
  if (!header || !secreto) return false;
  const esperado = createHash("sha256").update(`Bearer ${secreto}`).digest();
  const recibido = createHash("sha256").update(header).digest();
  return timingSafeEqual(esperado, recibido);
}

/**
 * Ventana de citas a recordar: las que empiezan entre 2 h y 24 h desde ahora.
 * Con un cron horario, cada cita entra en la ventana ~22 veces, pero
 * `reclamar_recordatorios` la marca de forma atómica la primera vez, así que
 * el envío es idempotente y tolera ejecuciones perdidas.
 */
export function ventanaRecordatorios(ahora: Date): { desde: Date; hasta: Date } {
  const hora = 60 * 60 * 1000;
  return { desde: new Date(ahora.getTime() + 2 * hora), hasta: new Date(ahora.getTime() + 24 * hora) };
}
