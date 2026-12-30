"use server";

import { revalidatePath } from "next/cache";
import { fallo, type ResultadoAccion } from "@/lib/acciones";
import { obtenerContextoPanel, permisos } from "@/lib/auth/sesion";
import { publicEnv } from "@/lib/env";
import { mensajeDeError } from "@/lib/errores";
import { formatearFechaLarga } from "@/lib/fechas";
import { generarToken, hashToken } from "@/lib/security/tokens";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";
import { linkWhatsApp, mensajeListaEspera } from "@/lib/whatsapp";

/**
 * Genera un enlace de aviso para alguien de la lista y devuelve el wa.me con el
 * mensaje listo. Permisos: RPC con es_miembro(owner/admin) y lectura bajo RLS.
 */
export async function avisarPorWhatsApp(entradaId: unknown): Promise<ResultadoAccion<{ url: string }>> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarCatalogo(ctx.rol)) return fallo("No tienes permiso.");
  const id = idSchema.safeParse(entradaId);
  if (!id.success) return fallo("Solicitud inválida.");

  const supabase = await createClient();
  const { data: e } = await supabase
    .from("lista_espera")
    .select("id, fecha, clientes!inner(nombre, telefono), servicios!inner(nombre)")
    .eq("id", id.data)
    .eq("negocio_id", ctx.negocio.id)
    .maybeSingle();
  if (!e) return fallo("No encontramos esa solicitud.");

  const token = generarToken();
  const { error } = await supabase.rpc("crear_aviso_lista_espera_panel", {
    p_entrada_id: e.id,
    p_token_hash: hashToken(token),
  });
  if (error) return fallo(mensajeDeError(error));

  revalidatePath("/panel/lista-espera");
  const mensaje = mensajeListaEspera({
    clienteNombre: e.clientes.nombre.split(" ")[0] ?? e.clientes.nombre,
    negocioNombre: ctx.negocio.nombre,
    servicioNombre: e.servicios.nombre,
    fechaTexto: formatearFechaLarga(`${e.fecha}T17:00:00Z`, "UTC"),
    link: `${publicEnv.NEXT_PUBLIC_SITE_URL}/espera/${token}`,
  });
  return { ok: true, datos: { url: linkWhatsApp(e.clientes.telefono, mensaje) } };
}

export async function quitarDeLista(entradaId: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  if (!permisos.gestionarCatalogo(ctx.rol)) return fallo("No tienes permiso.");
  const id = idSchema.safeParse(entradaId);
  if (!id.success) return fallo("Solicitud inválida.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("lista_espera")
    .update({ estado: "retirado" })
    .eq("id", id.data)
    .eq("negocio_id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  revalidatePath("/panel/lista-espera");
  return { ok: true };
}
