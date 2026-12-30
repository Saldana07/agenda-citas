"use server";

import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { mensajeDeError } from "@/lib/errores";
import { logger } from "@/lib/logger";
import { ipCliente } from "@/lib/security/ip";
import { LIMITES, permitir } from "@/lib/security/rate-limit";
import { generarToken, hashToken } from "@/lib/security/tokens";
import { verificarTurnstile } from "@/lib/security/turnstile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createPublicClient } from "@/lib/supabase/publico";
import type { ReservaCreada } from "@/features/reservas/server/acciones";
import { confirmarReserva } from "@/features/reservas/server/confirmacion";
import { diaConHorarioSchema, tokenSchema, tomarTurnoSchema, unirseSchema } from "../esquemas";

const DEMASIADAS = "Hiciste demasiadas solicitudes. Espera unos minutos e intenta de nuevo.";

/** ¿El día tiene horario? Distingue "lleno" (se ofrece la lista) de "cerrado". */
export async function diaConHorario(entrada: unknown): Promise<ResultadoAccion<boolean>> {
  const datos = diaConHorarioSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  if (!(await permitir(LIMITES.disponibilidadPorIp, await ipCliente()))) return fallo(DEMASIADAS);
  const { data, error } = await createPublicClient().rpc("dia_con_horario", {
    p_slug: datos.data.slug,
    p_servicio_id: datos.data.servicioId,
    p_profesional_id: datos.data.profesionalId as string,
    p_fecha: datos.data.fecha,
  });
  if (error) return fallo(mensajeDeError(error));
  return { ok: true, datos: data === true };
}

/**
 * Unirse a la lista de espera. Mismas defensas que una reserva: Zod, límite por
 * IP y por teléfono, Turnstile y RPC solo con service role.
 */
export async function unirseListaEspera(entrada: unknown): Promise<ResultadoAccion<{ token: string }>> {
  const datos = unirseSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  const d = datos.data;

  const ip = await ipCliente();
  if (!(await permitir(LIMITES.reservaPorIp, ip))) return fallo(DEMASIADAS);
  if (!(await permitir(LIMITES.reservaPorTelefono, d.telefono))) return fallo(DEMASIADAS);
  if (!(await verificarTurnstile(d.turnstileToken, ip, "lista_espera"))) {
    return fallo("No pudimos verificar que no eres un robot. Recarga la página e intenta de nuevo.");
  }

  const token = generarToken();
  const { error } = await createAdminClient().rpc("unirse_lista_espera", {
    p_slug: d.slug,
    p_servicio_id: d.servicioId,
    p_profesional_id: d.profesionalId as string,
    p_fecha: d.fecha,
    p_franja: d.franja,
    p_nombre: d.nombre,
    p_telefono: d.telefono,
    p_email: d.email as string,
    p_acepta_tratamiento_datos: d.aceptaDatos,
    p_token_hash: hashToken(token),
  });
  if (error) {
    if (error.code !== "P0001") logger.error("unirse_lista_espera falló", { code: error.code });
    return fallo(mensajeDeError(error));
  }
  return { ok: true, datos: { token } };
}

export async function salirListaEspera(token: unknown): Promise<ResultadoAccion> {
  const t = tokenSchema.safeParse(token);
  if (!t.success) return fallo(mensajeDeError({ message: "token_invalido" }));
  if (!(await permitir(LIMITES.tokenPorIp, await ipCliente()))) return fallo(DEMASIADAS);
  const { error } = await createAdminClient().rpc("salir_lista_espera", { p_token_hash: hashToken(t.data) });
  if (error) return fallo(mensajeDeError(error));
  return { ok: true };
}

/** Reserva un turno libre del día pedido usando los datos que el cliente ya dio. */
export async function tomarTurno(entrada: unknown): Promise<ResultadoAccion<ReservaCreada>> {
  const datos = tomarTurnoSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  if (!(await permitir(LIMITES.tokenPorIp, await ipCliente()))) return fallo(DEMASIADAS);

  const tokenGestion = generarToken();
  const { data, error } = await createAdminClient().rpc("tomar_turno_lista_espera", {
    p_token_hash: hashToken(datos.data.token),
    p_inicio: datos.data.inicio,
    p_token_gestion_hash: hashToken(tokenGestion),
  });
  if (error) {
    if (error.code !== "P0001") logger.error("tomar_turno_lista_espera falló", { code: error.code });
    return fallo(mensajeDeError(error));
  }
  const reserva = data as { cliente_email?: string | null };
  const entradaNombre = await nombreDeCita(tokenGestion);
  return confirmarReserva(tokenGestion, { nombre: entradaNombre, email: reserva.cliente_email ?? null });
}

async function nombreDeCita(tokenGestion: string): Promise<string> {
  const { data } = await createAdminClient().rpc("obtener_cita_por_token", {
    p_token_hash: hashToken(tokenGestion),
  });
  const nombre = (data as { cliente_nombre?: string | null } | null)?.cliente_nombre;
  return nombre ?? "";
}
