/**
 * Limpieza de datos personales (PII) antes de enviar algo a logs o Sentry.
 * Ley 1581 de 2012: minimizar el tratamiento de datos personales.
 */
const CLAVES_SENSIBLES = new Set([
  "telefono",
  "phone",
  "email",
  "correo",
  "nombre",
  "name",
  "notas",
  "alergias",
  "direccion",
  "password",
  "contrasena",
  "token",
  "token_hash",
  "access_token",
  "refresh_token",
  "authorization",
  "cookie",
  "set-cookie",
  "apikey",
  "p_telefono",
  "p_email",
  "p_nombre",
  "p_notas",
  "cf-turnstile-response",
]);

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Secuencias de 7+ dígitos (con separadores habituales): teléfonos, documentos.
const TELEFONO_RE = /\+?\d[\d\s().-]{6,}\d/g;
// Tokens de gestión en URLs: /reserva/<token> y /panel/invitacion/<token>
const RUTA_TOKEN_RE = /\/(reserva|invitacion)\/[A-Za-z0-9_-]{16,}/g;

// UUIDs y fechas ISO no son datos personales y no deben confundirse con teléfonos.
const PROTEGIDO_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?/gi;

function limpiarSegmento(segmento: string): string {
  return segmento.replace(TELEFONO_RE, "[telefono]");
}

export function limpiarTexto(texto: string): string {
  const base = texto.replace(EMAIL_RE, "[email]").replace(RUTA_TOKEN_RE, "/$1/[token]");
  let salida = "";
  let ultimo = 0;
  for (const m of base.matchAll(PROTEGIDO_RE)) {
    salida += limpiarSegmento(base.slice(ultimo, m.index)) + m[0];
    ultimo = m.index + m[0].length;
  }
  return salida + limpiarSegmento(base.slice(ultimo));
}

/** Copia profunda con claves sensibles redactadas y strings limpiados. */
export function limpiarDatos(valor: unknown, profundidad = 0): unknown {
  if (profundidad > 8) return "[profundo]";
  if (typeof valor === "string") return limpiarTexto(valor);
  if (Array.isArray(valor)) return valor.map((v) => limpiarDatos(v, profundidad + 1));
  if (valor && typeof valor === "object") {
    const salida: Record<string, unknown> = {};
    for (const [clave, v] of Object.entries(valor)) {
      salida[clave] = CLAVES_SENSIBLES.has(clave.toLowerCase())
        ? "[redactado]"
        : limpiarDatos(v, profundidad + 1);
    }
    return salida;
  }
  return valor;
}
