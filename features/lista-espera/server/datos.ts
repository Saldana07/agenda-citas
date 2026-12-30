import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/lib/security/tokens";
import { logger } from "@/lib/logger";
import { entradaPorTokenSchema, type EntradaPorToken } from "../tipos";

/**
 * Solicitud de la lista de espera a partir del token del enlace. Usa la service
 * role porque la RPC solo está concedida a ella (el token es la credencial).
 */
export async function obtenerEntradaPorToken(token: string): Promise<EntradaPorToken | null> {
  const { data, error } = await createAdminClient().rpc("obtener_lista_espera_por_token", {
    p_token_hash: hashToken(token),
  });
  if (error) {
    logger.error("No se pudo leer la lista de espera", { codigo: error.code });
    return null;
  }
  if (!data) return null;
  const r = entradaPorTokenSchema.safeParse(data);
  return r.success ? r.data : null;
}
