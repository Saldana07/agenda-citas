import { limpiarDatos, limpiarTexto } from "@/lib/privacidad";

/**
 * Logger mínimo que limpia datos personales antes de escribir.
 * Úsalo en lugar de console.* en código de servidor.
 */
type Nivel = "info" | "warn" | "error";

function escribir(nivel: Nivel, mensaje: string, contexto?: Record<string, unknown>) {
  const linea = JSON.stringify({
    nivel,
    mensaje: limpiarTexto(mensaje),
    ...(contexto ? { contexto: limpiarDatos(contexto) } : {}),
    ts: new Date().toISOString(),
  });
  if (nivel === "error") console.error(linea);
  else console.warn(linea);
}

export const logger = {
  info: (mensaje: string, contexto?: Record<string, unknown>) => escribir("info", mensaje, contexto),
  warn: (mensaje: string, contexto?: Record<string, unknown>) => escribir("warn", mensaje, contexto),
  error: (mensaje: string, contexto?: Record<string, unknown>) => escribir("error", mensaje, contexto),
};
