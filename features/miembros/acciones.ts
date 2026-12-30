"use server";

import { revalidatePath } from "next/cache";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { publicEnv } from "@/lib/env";
import { mensajeDeError } from "@/lib/errores";
import { generarToken, hashToken } from "@/lib/security/tokens";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";
import { enviarCorreo } from "@/features/correos/enviar";
import InvitacionEquipo from "@/emails/invitacion-equipo";
import { invitacionSchema, rolSchema } from "./esquemas";

const NOMBRE_ROL = { owner: "Dueño", admin: "Administrador", staff: "Profesional" } as const;
const DIAS_VIGENCIA = 7;

export async function invitarMiembro(entrada: unknown): Promise<ResultadoAccion<{ correoEnviado: boolean }>> {
  const ctx = await obtenerContextoPanel();
  const datos = invitacionSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  if (!permisos.invitarRol(ctx.rol, datos.data.rol)) return fallo("No puedes invitar con ese rol.");

  const token = generarToken();
  const supabase = await createClient();
  const { error } = await supabase.from("invitaciones").insert({
    negocio_id: ctx.negocio.id,
    email: datos.data.email,
    rol: datos.data.rol,
    token_hash: hashToken(token),
    expira_en: new Date(Date.now() + DIAS_VIGENCIA * 86_400_000).toISOString(),
    invitado_por: ctx.usuarioId,
  });
  if (error?.code === "23505")
    return fallo("Ya hay una invitación pendiente para ese correo. Revócala para enviar otra.");
  if (error) return fallo(mensajeDeError(error));

  const correoEnviado = await enviarCorreo({
    para: datos.data.email,
    asunto: `Te invitaron a ${ctx.negocio.nombre}`,
    contenido: InvitacionEquipo({
      negocioNombre: ctx.negocio.nombre,
      rol: NOMBRE_ROL[datos.data.rol],
      link: `${publicEnv.NEXT_PUBLIC_SITE_URL}/invitacion/${token}`,
    }),
  });
  revalidatePath("/panel/miembros");
  return { ok: true, datos: { correoEnviado } };
}

export async function revocarInvitacion(id: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  const invId = idSchema.safeParse(id);
  if (!invId.success) return fallo("Invitación inválida.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("invitaciones")
    .delete()
    .eq("id", invId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  revalidatePath("/panel/miembros");
  return { ok: true };
}

export async function actualizarMiembro(
  id: unknown,
  cambios: { rol?: unknown; activo?: unknown },
): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarMiembros(ctx.rol)) return fallo("No tienes permiso.");
  const miembroId = idSchema.safeParse(id);
  if (!miembroId.success) return fallo("Miembro inválido.");

  const fila: { rol?: "owner" | "admin" | "staff"; activo?: boolean } = {};
  if (cambios.rol !== undefined) {
    const rol = rolSchema.safeParse(cambios.rol);
    if (!rol.success) return fallo("Rol inválido.");
    fila.rol = rol.data;
  }
  if (cambios.activo !== undefined) {
    if (typeof cambios.activo !== "boolean") return fallo("Estado inválido.");
    fila.activo = cambios.activo;
  }

  // RLS: owner gestiona a todos; admin solo a staff. El trigger impide dejar al negocio sin owner.
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("miembros")
    .update(fila, { count: "exact" })
    .eq("id", miembroId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  if (count === 0) return fallo("No tienes permiso para modificar a este miembro.");
  revalidatePath("/panel/miembros");
  return { ok: true };
}

export async function eliminarMiembro(id: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarMiembros(ctx.rol)) return fallo("No tienes permiso.");
  const miembroId = idSchema.safeParse(id);
  if (!miembroId.success) return fallo("Miembro inválido.");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("miembros")
    .delete({ count: "exact" })
    .eq("id", miembroId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  if (count === 0) return fallo("No tienes permiso para quitar a este miembro.");
  revalidatePath("/panel/miembros");
  return { ok: true };
}
