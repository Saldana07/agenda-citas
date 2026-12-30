import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Tokens de un solo uso para gestionar citas e invitaciones.
 * - 32 bytes aleatorios (256 bits) codificados en base64url.
 * - En la base de datos se guarda SOLO el hash SHA-256 (hex).
 */
export const TOKEN_BYTES = 32;
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export function generarToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Formato válido de un token generado por `generarToken` (32 bytes => 43 caracteres). */
export function esFormatoTokenValido(token: string): boolean {
  return TOKEN_RE.test(token);
}

/** Comparación en tiempo constante de dos hashes hex. */
export function hashesIguales(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && ba.length > 0 && timingSafeEqual(ba, bb);
}
