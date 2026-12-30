"use server";

import { revalidatePath } from "next/cache";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { mensajeDeError } from "@/lib/errores";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";
import { servicioSchema } from "./esquemas";

export async function guardarServicio(id: unknown, entrada: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarCatalogo(ctx.rol)) return fallo("No tienes permiso.");
  const datos = servicioSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const fila = {
    nombre: datos.data.nombre,
    descripcion: datos.data.descripcion,
    duracion_min: datos.data.duracionMin,
    precio_cop: datos.data.precioCop,
    buffer_min: datos.data.bufferMin,
    activo: datos.data.activo,
  };
  const supabase = await createClient();
  let error;
  if (id === null) {
    ({ error } = await supabase.from("servicios").insert({ ...fila, negocio_id: ctx.negocio.id }));
  } else {
    const servicioId = idSchema.safeParse(id);
    if (!servicioId.success) return fallo("Servicio inválido.");
    ({ error } = await supabase
      .from("servicios")
      .update(fila)
      .eq("id", servicioId.data)
      .eq("negocio_id", ctx.negocio.id));
  }
  if (error) return fallo(mensajeDeError(error));
  revalidatePath("/panel/servicios");
  return { ok: true };
}

export async function eliminarServicio(id: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarCatalogo(ctx.rol)) return fallo("No tienes permiso.");
  const servicioId = idSchema.safeParse(id);
  if (!servicioId.success) return fallo("Servicio inválido.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("servicios")
    .delete()
    .eq("id", servicioId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error?.code === "23503") return fallo("Este servicio tiene citas. Desactívalo en lugar de eliminarlo.");
  if (error) return fallo(mensajeDeError(error));
  revalidatePath("/panel/servicios");
  return { ok: true };
}
