import "server-only";
import { publicEnv } from "@/lib/env";
import { mensajeDeError } from "@/lib/errores";
import { formatearCOP } from "@/lib/dinero";
import { formatearFechaHora } from "@/lib/fechas";
import { fallo, type ResultadoAccion } from "@/lib/acciones";
import { enviarCorreo } from "@/features/correos/enviar";
import ConfirmacionReserva from "@/emails/confirmacion-reserva";
import type { ReservaCreada } from "./acciones";
import { obtenerCitaPorToken } from "./datos";

const linkGestion = (token: string) => `${publicEnv.NEXT_PUBLIC_SITE_URL}/reserva/${token}`;

/**
 * Lee la cita recién creada (por su token de gestión), envía el correo de
 * confirmación si hay email y arma el resumen para la pantalla.
 * La usan la reserva normal y la que se toma desde la lista de espera.
 */
export async function confirmarReserva(
  token: string,
  cliente: { nombre: string; email: string | null },
): Promise<ResultadoAccion<ReservaCreada>> {
  const cita = await obtenerCitaPorToken(token);
  if (!cita) return fallo(mensajeDeError(null));

  const fechaHora = formatearFechaHora(cita.inicio, cita.negocio.zona_horaria);
  let correoEnviado = false;
  if (cliente.email) {
    correoEnviado = await enviarCorreo({
      para: cliente.email,
      asunto: `Cita confirmada en ${cita.negocio.nombre}`,
      claveIdempotencia: `confirmacion-${cita.cita_id}`,
      contenido: ConfirmacionReserva({
        clienteNombre: cliente.nombre,
        negocioNombre: cita.negocio.nombre,
        servicioNombre: cita.servicio.nombre,
        profesionalNombre: cita.profesional.nombre,
        fechaHora,
        precio: formatearCOP(cita.precio_cop),
        direccion: cita.negocio.direccion,
        linkGestion: linkGestion(token),
        politicaHoras: cita.negocio.politica_cancelacion_horas,
      }),
    });
  }

  return {
    ok: true,
    datos: {
      token,
      inicio: cita.inicio,
      servicio: cita.servicio.nombre,
      profesional: cita.profesional.nombre,
      precio: formatearCOP(cita.precio_cop),
      fechaHora,
      correoEnviado,
    },
  };
}
