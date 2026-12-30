"use server";

import { after } from "next/server";
import { procesarListaEspera } from "@/features/lista-espera/server/avisos";
import { revalidatePath } from "next/cache";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { obtenerContextoPanel } from "@/lib/auth/sesion";
import { calcularHorariosLibres } from "@/lib/disponibilidad";
import { publicEnv } from "@/lib/env";
import { mensajeDeError } from "@/lib/errores";
import { formatearFechaHora, sumarDias, aInstante } from "@/lib/fechas";
import { generarToken, hashToken } from "@/lib/security/tokens";
import { createClient } from "@/lib/supabase/server";
import { idSchema } from "@/lib/validacion";
import { linkWhatsApp, mensajeConfirmacion } from "@/lib/whatsapp";
import { cambiarEstadoSchema, citaPanelSchema, horariosPanelSchema } from "./esquemas";

export async function cambiarEstadoCita(entrada: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  const datos = cambiarEstadoSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  // RLS: owner/admin cualquier cita; staff solo las suyas.
  const { error, count } = await supabase
    .from("citas")
    .update({ estado: datos.data.estado }, { count: "exact" })
    .eq("id", datos.data.citaId)
    .eq("negocio_id", ctx.negocio.id);
  if (error) return fallo(mensajeDeError(error));
  if (count === 0) return fallo("No puedes modificar esta cita.");
  if (datos.data.estado === "cancelada") after(procesarListaEspera);
  revalidatePath("/panel/agenda");
  return { ok: true };
}

/**
 * Horarios libres para agendar desde el panel. Usa el módulo puro
 * lib/disponibilidad.ts con datos leídos bajo RLS.
 */
export async function horariosLibresPanel(entrada: unknown): Promise<ResultadoAccion<string[]>> {
  const ctx = await obtenerContextoPanel();
  const datos = horariosPanelSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  const { profesionalId, servicioId, fecha, comoCliente } = datos.data;
  const tz = ctx.negocio.zona_horaria;

  const supabase = await createClient();
  const desde = aInstante(sumarDias(fecha, -1), "00:00", tz).toISOString();
  const hasta = aInstante(sumarDias(fecha, 2), "00:00", tz).toISOString();
  const [profesional, servicio, horarios, bloqueos, citas] = await Promise.all([
    supabase
      .from("profesionales")
      .select("intervalo_min")
      .eq("id", profesionalId)
      .eq("negocio_id", ctx.negocio.id)
      .maybeSingle(),
    supabase
      .from("servicios")
      .select("duracion_min, buffer_min")
      .eq("id", servicioId)
      .eq("negocio_id", ctx.negocio.id)
      .maybeSingle(),
    supabase
      .from("horarios_laborales")
      .select("dia_semana, hora_inicio, hora_fin")
      .eq("profesional_id", profesionalId),
    supabase
      .from("bloqueos")
      .select("inicio, fin")
      .eq("profesional_id", profesionalId)
      .lt("inicio", hasta)
      .gt("fin", desde),
    supabase
      .from("citas")
      .select("inicio, ocupado_hasta")
      .eq("profesional_id", profesionalId)
      .neq("estado", "cancelada")
      .lt("inicio", hasta)
      .gt("ocupado_hasta", desde),
  ]);
  if (!servicio.data) return fallo("Servicio no encontrado.");

  const libres = calcularHorariosLibres({
    fecha,
    zonaHoraria: tz,
    duracionMin: servicio.data.duracion_min,
    bufferMin: servicio.data.buffer_min,
    horarios: (horarios.data ?? []).map((h) => ({
      diaSemana: h.dia_semana,
      horaInicio: h.hora_inicio,
      horaFin: h.hora_fin,
    })),
    bloqueos: (bloqueos.data ?? []).map((b) => ({ inicio: new Date(b.inicio), fin: new Date(b.fin) })),
    citas: (citas.data ?? []).map((c) => ({ inicio: new Date(c.inicio), fin: new Date(c.ocupado_hasta) })),
    ahora: new Date(),
    // El equipo puede agendar para "ya mismo"; la vista previa usa la regla del cliente.
    antelacionMinimaMin: comoCliente ? ctx.negocio.antelacion_minima_min : 0,
    // El cliente ve las horas elegidas; el equipo puede agendar cada 15 min.
    pasoMin: comoCliente ? (profesional.data?.intervalo_min ?? undefined) : undefined,
  });
  return { ok: true, datos: libres.map((s) => s.inicio.toISOString()) };
}

export async function crearCitaPanel(entrada: unknown): Promise<ResultadoAccion> {
  const ctx = await obtenerContextoPanel();
  const datos = citaPanelSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);
  const d = datos.data;
  const supabase = await createClient();

  let clienteId = d.clienteId;
  if (!clienteId && d.nuevoCliente) {
    const { data: existente } = await supabase
      .from("clientes")
      .select("id")
      .eq("negocio_id", ctx.negocio.id)
      .eq("telefono", d.nuevoCliente.telefono)
      .maybeSingle();
    if (existente) clienteId = existente.id;
    else {
      const { data: nuevo, error } = await supabase
        .from("clientes")
        .insert({
          negocio_id: ctx.negocio.id,
          nombre: d.nuevoCliente.nombre,
          telefono: d.nuevoCliente.telefono,
        })
        .select("id")
        .single();
      if (error || !nuevo) return fallo(mensajeDeError(error));
      clienteId = nuevo.id;
    }
  }

  const { error } = await supabase.from("citas").insert({
    negocio_id: ctx.negocio.id,
    profesional_id: d.profesionalId,
    servicio_id: d.servicioId,
    cliente_id: clienteId,
    inicio: d.inicio,
    notas: d.notas,
    origen: "panel",
    estado: "confirmada",
    // Marcadores: el trigger citas_calcular los reemplaza con los valores del servicio.
    fin: d.inicio,
    ocupado_hasta: d.inicio,
    precio_cop: 0,
  });
  if (error) return fallo(mensajeDeError(error));
  revalidatePath("/panel/agenda");
  return { ok: true };
}

/** Genera un enlace wa.me con la confirmación y un enlace de gestión nuevo. */
export async function enlaceWhatsAppCita(citaId: unknown): Promise<ResultadoAccion<{ url: string }>> {
  const ctx = await obtenerContextoPanel();
  const id = idSchema.safeParse(citaId);
  if (!id.success) return fallo("Cita inválida.");

  const supabase = await createClient();
  const { data: cita } = await supabase
    .from("citas")
    .select("id, inicio, estado, clientes(nombre, telefono), servicios(nombre), profesionales(nombre)")
    .eq("id", id.data)
    .eq("negocio_id", ctx.negocio.id)
    .maybeSingle();
  if (!cita?.clientes) return fallo("La cita no tiene un cliente con teléfono.");

  let linkGestion: string | null = null;
  if (["pendiente", "confirmada"].includes(cita.estado) && new Date(cita.inicio) > new Date()) {
    const token = generarToken();
    const { error } = await supabase.rpc("crear_token_gestion_panel", {
      p_cita_id: cita.id,
      p_token_hash: hashToken(token),
    });
    if (!error) linkGestion = `${publicEnv.NEXT_PUBLIC_SITE_URL}/reserva/${token}`;
  }

  const mensaje = mensajeConfirmacion({
    clienteNombre: cita.clientes.nombre.split(" ")[0] ?? cita.clientes.nombre,
    negocioNombre: ctx.negocio.nombre,
    servicioNombre: cita.servicios?.nombre ?? "tu servicio",
    profesionalNombre: cita.profesionales?.nombre ?? "nuestro equipo",
    fechaHoraTexto: formatearFechaHora(cita.inicio, ctx.negocio.zona_horaria),
    direccion: ctx.negocio.direccion,
    linkGestion,
  });
  return { ok: true, datos: { url: linkWhatsApp(cita.clientes.telefono, mensaje) } };
}
