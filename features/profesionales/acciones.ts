"use server";

import { revalidatePath } from "next/cache";
import { fromZonedTime } from "date-fns-tz";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { mensajeDeError } from "@/lib/errores";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";
import { bloqueoSchema, profesionalSchema, serviciosAsignadosSchema } from "./esquemas";

async function contextoAdmin() {
  const ctx = await obtenerContextoPanel();
  return permisos.gestionarCatalogo(ctx.rol) ? ctx : null;
}

function refrescar(id?: string) {
  revalidatePath("/panel/profesionales");
  if (id) revalidatePath(`/panel/profesionales/${id}`);
}

export async function guardarProfesional(
  id: unknown,
  entrada: unknown,
): Promise<ResultadoAccion<{ id: string }>> {
  const ctx = await contextoAdmin();
  if (!ctx) return fallo("No tienes permiso.");
  const datos = profesionalSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const fila = {
    nombre: datos.data.nombre,
    bio: datos.data.bio,
    activo: datos.data.activo,
    miembro_id: datos.data.miembroId,
  };
  const supabase = await createClient();
  if (id === null) {
    const { data, error } = await supabase
      .from("profesionales")
      .insert({ ...fila, negocio_id: ctx.negocio.id })
      .select("id")
      .single();
    if (error || !data)
      return fallo(
        error?.code === "23505" ? "Ese miembro ya está vinculado a otro profesional." : mensajeDeError(error),
      );
    refrescar(data.id);
    return { ok: true, datos: { id: data.id } };
  }
  const profId = idSchema.safeParse(id);
  if (!profId.success) return fallo("Profesional inválido.");
  const { error } = await supabase
    .from("profesionales")
    .update(fila)
    .eq("id", profId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error)
    return fallo(
      error.code === "23505" ? "Ese miembro ya está vinculado a otro profesional." : mensajeDeError(error),
    );
  refrescar(profId.data);
  return { ok: true, datos: { id: profId.data } };
}

export async function eliminarProfesional(id: unknown): Promise<ResultadoAccion> {
  const ctx = await contextoAdmin();
  if (!ctx) return fallo("No tienes permiso.");
  const profId = idSchema.safeParse(id);
  if (!profId.success) return fallo("Profesional inválido.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("profesionales")
    .delete()
    .eq("id", profId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error?.code === "23503")
    return fallo("Este profesional tiene citas. Desactívalo en lugar de eliminarlo.");
  if (error) return fallo(mensajeDeError(error));
  refrescar();
  return { ok: true };
}

export async function asignarServicios(profesionalId: unknown, entrada: unknown): Promise<ResultadoAccion> {
  const ctx = await contextoAdmin();
  if (!ctx) return fallo("No tienes permiso.");
  const profId = idSchema.safeParse(profesionalId);
  const datos = serviciosAsignadosSchema.safeParse(entrada);
  if (!profId.success) return fallo("Profesional inválido.");
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const ids = datos.data.servicioIds;
  let borrado = supabase
    .from("profesional_servicios")
    .delete()
    .eq("profesional_id", profId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (ids.length > 0) borrado = borrado.not("servicio_id", "in", `(${ids.join(",")})`);
  const { error: e1 } = await borrado;
  if (e1) return fallo(mensajeDeError(e1));

  if (ids.length > 0) {
    const { error: e2 } = await supabase.from("profesional_servicios").upsert(
      ids.map((servicio_id) => ({ profesional_id: profId.data, servicio_id, negocio_id: ctx.negocio.id })),
      { onConflict: "profesional_id,servicio_id", ignoreDuplicates: true },
    );
    if (e2) return fallo(mensajeDeError(e2));
  }
  refrescar(profId.data);
  return { ok: true };
}

export async function agregarBloqueo(profesionalId: unknown, entrada: unknown): Promise<ResultadoAccion> {
  const ctx = await contextoAdmin();
  if (!ctx) return fallo("No tienes permiso.");
  const profId = idSchema.safeParse(profesionalId);
  const datos = bloqueoSchema.safeParse(entrada);
  if (!profId.success) return fallo("Profesional inválido.");
  if (!datos.success) return errorValidacion(datos.error);

  // La hora escrita es hora local del negocio; se guarda en UTC.
  const tz = ctx.negocio.zona_horaria;
  const supabase = await createClient();
  const { error } = await supabase.from("bloqueos").insert({
    negocio_id: ctx.negocio.id,
    profesional_id: profId.data,
    inicio: fromZonedTime(datos.data.inicio, tz).toISOString(),
    fin: fromZonedTime(datos.data.fin, tz).toISOString(),
    motivo: datos.data.motivo,
  });
  if (error) return fallo(mensajeDeError(error));
  refrescar(profId.data);
  return { ok: true };
}

export async function eliminarBloqueo(id: unknown, profesionalId: string): Promise<ResultadoAccion> {
  const ctx = await contextoAdmin();
  if (!ctx) return fallo("No tienes permiso.");
  const bloqueoId = idSchema.safeParse(id);
  if (!bloqueoId.success) return fallo("Bloqueo inválido.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("bloqueos")
    .delete()
    .eq("id", bloqueoId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  refrescar(profesionalId);
  return { ok: true };
}
