import "server-only";
import type { ReactElement } from "react";
import { Resend } from "resend";
import { serverEnv } from "@/lib/env.server";
import { logger } from "@/lib/logger";

let cliente: Resend | null = null;

interface Correo {
  para: string;
  asunto: string;
  contenido: ReactElement;
  /** Evita duplicados si el envío se reintenta (Resend lo respeta 24 h). */
  claveIdempotencia?: string;
}

/** Envía un correo transaccional. Nunca lanza: devuelve true/false. */
export async function enviarCorreo({ para, asunto, contenido, claveIdempotencia }: Correo): Promise<boolean> {
  try {
    const clave = serverEnv().RESEND_API_KEY;
    if (!clave) {
      // Solo fuera de producción (validado en env.server.ts): no se envía, se registra.
      logger.warn("RESEND_API_KEY no configurada; correo omitido", { asunto });
      return false;
    }
    cliente ??= new Resend(clave);
    const { error } = await cliente.emails.send(
      { from: serverEnv().EMAIL_FROM, to: [para], subject: asunto, react: contenido },
      claveIdempotencia ? { idempotencyKey: claveIdempotencia } : undefined,
    );
    if (error) {
      logger.error("Resend rechazó el correo", { nombre: error.name, asunto });
      return false;
    }
    return true;
  } catch (e) {
    logger.error("Fallo al enviar correo", { error: e instanceof Error ? e.message : "desconocido", asunto });
    return false;
  }
}
