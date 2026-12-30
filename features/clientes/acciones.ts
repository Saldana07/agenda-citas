"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { mensajeDeError } from "@/lib/errores";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";
import { clienteSchema } from "./esquemas";

export async function guardarCliente(
  id: unknown,
  entrada: unknown,
): Promise<ResultadoAccion<{ id: string }>> {
  const ctx = await obtenerContextoPanel();
  const datos = clienteSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  const supabase = await createClient();

  if (id === null) {
    // Cualquier miembro puede registrar clientes (necesario para agendar).
    const { data, error } = await supabase
      .from("clientes")
      .insert({ ...datos.data, negocio_id: ctx.negocio.id })
      .select("id")
      .single();
    if (error?.code === "23505") return fallo("Ya existe un cliente con ese teléfono.");
    if (error || !data) return fallo(mensajeDeError(error));
    revalidatePath("/panel/clientes");
    return { ok: true, datos: { id: data.id } };
  }

  if (!permisos.gestionarClientes(ctx.rol)) return fallo("No tienes permiso para editar clientes.");
  const clienteId = idSchema.safeParse(id);
  if (!clienteId.success) return fallo("Cliente inválido.");
  const { error } = await supabase
    .from("clientes")
    .update(datos.data)
    .eq("id", clienteId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error?.code === "23505") return fallo("Ya existe un cliente con ese teléfono.");
  if (error) return fallo(mensajeDeError(error));
  revalidatePath(`/panel/clientes/${clienteId.data}`);
  return { ok: true, datos: { id: clienteId.data } };
}

/**
 * Supresión de datos (Ley 1581, derecho de supresión). Las citas se conservan
 * anónimas (cliente_id = NULL) y la acción queda en audit_log.
 */
export async function eliminarCliente(id: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarClientes(ctx.rol)) return fallo("No tienes permiso para eliminar clientes.");
  const clienteId = idSchema.safeParse(id);
  if (!clienteId.success) return fallo("Cliente inválido.");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("clientes")
    .delete({ count: "exact" })
    .eq("id", clienteId.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  if (count === 0) return fallo("No se encontró el cliente.");
  revalidatePath("/panel/clientes");
  redirect("/panel/clientes");
}
