import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/publico";
import { hashToken } from "@/lib/security/tokens";
import { logger } from "@/lib/logger";
import {
  citaPorTokenSchema,
  negocioPublicoSchema,
  type CitaPorToken,
  type HorarioLibre,
  type NegocioPublico,
} from "../tipos";

/** Perfil público del negocio (RPC de solo lectura con la clave anónima). */
export const obtenerNegocioPublico = cache(async (slug: string): Promise<NegocioPublico | null> => {
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return null;
  const { data, error } = await createPublicClient().rpc("obtener_negocio_publico", { p_slug: slug });
  if (error) {
    logger.error("obtener_negocio_publico falló", { code: error.code });
    return null;
  }
  const r = negocioPublicoSchema.safeParse(data);
  return r.success ? r.data : null;
});

export async function obtenerHorariosLibres(params: {
  slug: string;
  servicioId: string;
  profesionalId: string | null;
  fecha: string;
}): Promise<HorarioLibre[]> {
  const { data, error } = await createPublicClient().rpc("obtener_disponibilidad", {
    p_slug: params.slug,
    p_servicio_id: params.servicioId,
    // La RPC acepta null para "cualquier profesional".
    p_profesional_id: params.profesionalId as string,
    p_fecha: params.fecha,
  });
  if (error || !data) {
    if (error) logger.error("obtener_disponibilidad falló", { code: error.code });
    return [];
  }
  // "Cualquiera": una sola opción por hora (la asignación final la hace la BD).
  const porHora = new Map<string, HorarioLibre>();
  for (const s of data) {
    const inicio = new Date(s.inicio).toISOString();
    if (!porHora.has(inicio)) porHora.set(inicio, { inicio, profesionalId: s.profesional_id });
  }
  return [...porHora.values()];
}

/**
 * Cita asociada a un token de gestión. Usa la service role SOLO para invocar
 * la RPC obtener_cita_por_token (EXECUTE concedido únicamente a service_role).
 */
export async function obtenerCitaPorToken(token: string): Promise<CitaPorToken | null> {
  const { data, error } = await createAdminClient().rpc("obtener_cita_por_token", {
    p_token_hash: hashToken(token),
  });
  if (error) {
    logger.error("obtener_cita_por_token falló", { code: error.code });
    return null;
  }
  const r = citaPorTokenSchema.safeParse(data);
  return r.success ? r.data : null;
}
