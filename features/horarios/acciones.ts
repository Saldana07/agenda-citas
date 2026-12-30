"use server";

import { revalidatePath } from "next/cache";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { mensajeDeError } from "@/lib/errores";
import { createClient } from "@/lib/supabase/server";
import { semanaSchema } from "./semana";

/**
 * Reemplaza el horario semanal de un profesional. La validación se repite en la
 * base de datos (RPC con RLS: solo owner/admin del negocio).
 */
export async function guardarHorarioSemana(entrada: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarCatalogo(ctx.rol)) return fallo("No tienes permiso para cambiar horarios.");
  const datos = semanaSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const { error } = await supabase.rpc("guardar_horario_semana", {
    p_profesional_id: datos.data.profesionalId,
    p_franjas: datos.data.franjas,
    p_intervalo_min: datos.data.intervaloMin,
  });
  if (error) return fallo(mensajeDeError(error));

  revalidatePath("/panel/horarios");
  revalidatePath(`/panel/profesionales/${datos.data.profesionalId}`);
  return { ok: true };
}
