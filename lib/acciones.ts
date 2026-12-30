import type { z } from "zod";

/** Resultado uniforme de las Server Actions. */
export type ResultadoAccion<T = undefined> =
  | ({ ok: true } & (T extends undefined ? { datos?: undefined } : { datos: T }))
  | { ok: false; error: string; campos?: Record<string, string[]> };

export function errorValidacion(error: z.ZodError): {
  ok: false;
  error: string;
  campos: Record<string, string[]>;
} {
  const campos: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const clave = issue.path.join(".") || "_";
    (campos[clave] ??= []).push(issue.message);
  }
  return { ok: false, error: "Revisa los datos del formulario.", campos };
}

export function fallo(error: string): { ok: false; error: string } {
  return { ok: false, error };
}
