import "server-only";
import { z } from "zod";
import { serverEnv } from "@/lib/env.server";

const respuestaSchema = z.object({
  success: z.boolean(),
  "error-codes": z.array(z.string()).optional(),
  hostname: z.string().optional(),
  action: z.string().optional(),
});

/**
 * Verifica en el servidor el token de Cloudflare Turnstile.
 * https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
export async function verificarTurnstile(
  token: string,
  ip: string | null,
  accionEsperada?: string,
): Promise<boolean> {
  if (!token || token.length > 2048) return false;

  const body = new URLSearchParams({ secret: serverEnv().TURNSTILE_SECRET_KEY, response: token });
  if (ip) body.set("remoteip", ip);

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) return false;
    const datos = respuestaSchema.safeParse(await res.json());
    if (!datos.success || !datos.data.success) return false;
    // Las claves de prueba de Cloudflare no devuelven action.
    if (accionEsperada && datos.data.action && datos.data.action !== accionEsperada) return false;
    return true;
  } catch {
    return false; // Ante la duda, se niega.
  }
}
