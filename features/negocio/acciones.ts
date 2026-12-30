"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import {
  COOKIE_NEGOCIO,
  obtenerContextoPanel,
  obtenerMembresias,
  permisos,
  requerirUsuario,
} from "@/lib/auth/sesion";
import { createClient } from "@/lib/supabase/server";
import { mensajeDeError } from "@/lib/errores";
import { crearNegocioSchema, editarNegocioSchema } from "./esquemas";

const opcionesCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/panel",
  maxAge: 60 * 60 * 24 * 365,
};

export async function crearNegocio(entrada: unknown): Promise<ResultadoAccion> {
  await requerirUsuario();
  const datos = crearNegocioSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const { data: negocioId, error } = await supabase.rpc("crear_negocio", {
    p_nombre: datos.data.nombre,
    p_slug: datos.data.slug,
    p_telefono_whatsapp: datos.data.telefonoWhatsapp ?? undefined,
    p_tipo: datos.data.tipo,
  });
  if (error || !negocioId) {
    if (error?.message === "slug_en_uso")
      return { ok: false, error: mensajeDeError(error), campos: { slug: [mensajeDeError(error)] } };
    return fallo(mensajeDeError(error));
  }

  (await cookies()).set(COOKIE_NEGOCIO, negocioId, opcionesCookie);
  redirect("/panel/profesionales");
}

export async function cambiarNegocioActivo(negocioId: unknown): Promise<void> {
  const id = z.uuid().safeParse(negocioId);
  if (!id.success) return;
  const membresias = await obtenerMembresias();
  // Solo se acepta un negocio del que el usuario sea miembro activo.
  if (!membresias.some((m) => m.negocio.id === id.data)) return;
  (await cookies()).set(COOKIE_NEGOCIO, id.data, opcionesCookie);
  revalidatePath("/panel", "layout");
}

export async function actualizarNegocio(entrada: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.editarNegocio(ctx.rol)) return fallo("No tienes permiso para editar el negocio.");
  const datos = editarNegocioSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("negocios")
    .update({
      nombre: datos.data.nombre,
      tipo: datos.data.tipo,
      telefono_whatsapp: datos.data.telefonoWhatsapp,
      direccion: datos.data.direccion,
      zona_horaria: datos.data.zonaHoraria,
      politica_cancelacion_horas: datos.data.politicaCancelacionHoras,
      antelacion_minima_min: datos.data.antelacionMinimaMin,
      activo: datos.data.activo,
    })
    .eq("id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  revalidatePath("/panel", "layout");
  return { ok: true };
}

/**
 * Guarda la URL del logo ya subido al bucket público. Solo se aceptan URLs del
 * bucket "publico" dentro de la carpeta del propio negocio.
 */
export async function guardarLogo(url: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.editarNegocio(ctx.rol)) return fallo("No tienes permiso.");
  const { publicEnv } = await import("@/lib/env");
  const prefijo = `${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/publico/${ctx.negocio.id}/`;
  if (
    url !== null &&
    (typeof url !== "string" || !url.startsWith(prefijo) || url.length > 1000 || /[\s"'<>]/.test(url))
  ) {
    return fallo("URL de logo inválida.");
  }
  const supabase = await createClient();
  const { error } = await supabase.from("negocios").update({ logo_url: url }).eq("id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  revalidatePath("/panel/negocio");
  return { ok: true };
}
