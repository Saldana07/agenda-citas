import { parsePhoneNumberFromString } from "libphonenumber-js/min";

/**
 * Normaliza un teléfono a E.164 (+573001234567). Por defecto asume Colombia.
 * Devuelve null si no es un número válido.
 */
export function normalizarTelefono(entrada: string, paisPorDefecto: "CO" = "CO"): string | null {
  const limpio = entrada.trim();
  if (!limpio || limpio.length > 30) return null;
  const numero = parsePhoneNumberFromString(limpio, paisPorDefecto);
  if (!numero || !numero.isValid()) return null;
  return numero.number; // E.164
}

export const E164_RE = /^\+[1-9]\d{7,14}$/;

/** "+57 300 123 4567" para mostrar. */
export function formatearTelefono(e164: string): string {
  const numero = parsePhoneNumberFromString(e164);
  return numero ? numero.formatInternational() : e164;
}

/** Enmascara un teléfono para logs: +57******4567 */
export function enmascararTelefono(e164: string): string {
  if (e164.length < 6) return "***";
  return `${e164.slice(0, 3)}${"*".repeat(Math.max(0, e164.length - 7))}${e164.slice(-4)}`;
}
