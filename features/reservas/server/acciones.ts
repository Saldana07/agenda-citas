"use server";

import { after } from "next/server";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { mensajeDeError } from "@/lib/errores";
import { logger } from "@/lib/logger";
import { ipCliente } from "@/lib/security/ip";
import { LIMITES, permitir } from "@/lib/security/rate-limit";
import { generarToken, hashToken } from "@/lib/security/tokens";
import { verificarTurnstile } from "@/lib/security/turnstile";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  consultaDisponibilidadSchema,
  disponibilidadReprogramarSchema,
  reprogramarSchema,
  reservaSchema,
  tokenSchema,
} from "../esquemas";
import type { HorarioLibre } from "../tipos";
import { procesarListaEspera } from "@/features/lista-espera/server/avisos";
import { confirmarReserva } from "./confirmacion";
import { obtenerCitaPorToken, obtenerHorariosLibres } from "./datos";

const DEMASIADAS = "Hiciste demasiadas solicitudes. Espera unos minutos e intenta de nuevo.";

export async function consultarDisponibilidad(entrada: unknown): Promise<ResultadoAccion<HorarioLibre[]>> {
  const datos = consultaDisponibilidadSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  if (!(await permitir(LIMITES.disponibilidadPorIp, await ipCliente()))) return fallo(DEMASIADAS);
  return { ok: true, datos: await obtenerHorariosLibres(datos.data) };
}

export interface ReservaCreada {
  token: string;
  inicio: string;
  servicio: string;
  profesional: string;
  precio: string;
  fechaHora: string;
  correoEnviado: boolean;
}

/**
 * Crea una reserva pública. Orden de defensas:
 * 1. Validación Zod (precio/duración/fin nunca se aceptan del cliente).
 * 2. Rate limit por IP y por teléfono (Upstash).
 * 3. Cloudflare Turnstile verificado en el servidor.
 * 4. RPC crear_reserva_publica: revalida disponibilidad, crea cliente + cita en
 *    una transacción; el constraint de exclusión tiene la última palabra.
 */
export async function crearReserva(entrada: unknown): Promise<ResultadoAccion<ReservaCreada>> {
  const datos = reservaSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  const d = datos.data;

  const ip = await ipCliente();
  if (!(await permitir(LIMITES.reservaPorIp, ip))) return fallo(DEMASIADAS);
  if (!(await permitir(LIMITES.reservaPorTelefono, d.telefono))) return fallo(DEMASIADAS);

  if (!(await verificarTurnstile(d.turnstileToken, ip, "reserva"))) {
    return fallo("No pudimos verificar que no eres un robot. Recarga la página e intenta de nuevo.");
  }

  const token = generarToken();
  const admin = createAdminClient();
  const { error } = await admin.rpc("crear_reserva_publica", {
    p_slug: d.slug,
    p_servicio_id: d.servicioId,
    p_profesional_id: d.profesionalId as string,
    p_inicio: d.inicio,
    p_nombre: d.nombre,
    p_telefono: d.telefono,
    p_email: d.email as string,
    p_notas: d.notas as string,
    p_acepta_tratamiento_datos: d.aceptaDatos,
    p_token_hash: hashToken(token),
  });
  if (error) {
    if (error.code !== "P0001") logger.error("crear_reserva_publica falló", { code: error.code });
    return fallo(mensajeDeError(error));
  }

  return confirmarReserva(token, { nombre: d.nombre, email: d.email });
}

async function limitarToken(): Promise<boolean> {
  return permitir(LIMITES.tokenPorIp, await ipCliente());
}

export async function cancelarReserva(token: unknown): Promise<ResultadoAccion> {
  const t = tokenSchema.safeParse(token);
  if (!t.success) return fallo(mensajeDeError({ message: "token_invalido" }));
  if (!(await limitarToken())) return fallo(DEMASIADAS);

  const { error } = await createAdminClient().rpc("cancelar_cita_por_token", {
    p_token_hash: hashToken(t.data),
  });
  if (error) return fallo(mensajeDeError(error));
  // El turno liberado se ofrece a la lista de espera sin hacer esperar al cliente.
  after(procesarListaEspera);
  return { ok: true };
}

export async function consultarDisponibilidadReprogramacion(
  entrada: unknown,
): Promise<ResultadoAccion<HorarioLibre[]>> {
  const datos = disponibilidadReprogramarSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  if (!(await limitarToken())) return fallo(DEMASIADAS);

  const cita = await obtenerCitaPorToken(datos.data.token);
  if (!cita || !cita.puede_modificar) return fallo(mensajeDeError({ message: "cita_no_modificable" }));

  const horarios = await obtenerHorariosLibres({
    slug: cita.negocio.slug,
    servicioId: cita.servicio.id,
    profesionalId: cita.profesional.id,
    fecha: datos.data.fecha,
  });
  return { ok: true, datos: horarios };
}

export async function reprogramarReserva(entrada: unknown): Promise<ResultadoAccion<{ token: string }>> {
  const datos = reprogramarSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  if (!(await limitarToken())) return fallo(DEMASIADAS);

  const nuevoToken = generarToken();
  const { error } = await createAdminClient().rpc("reprogramar_cita_por_token", {
    p_token_hash: hashToken(datos.data.token),
    p_nuevo_inicio: datos.data.nuevoInicio,
    p_nuevo_token_hash: hashToken(nuevoToken),
  });
  if (error) return fallo(mensajeDeError(error));
  after(procesarListaEspera);
  return { ok: true, datos: { token: nuevoToken } };
}
