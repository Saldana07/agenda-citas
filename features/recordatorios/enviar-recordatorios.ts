import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { formatearFechaHora } from "@/lib/fechas";
import { logger } from "@/lib/logger";
import { generarToken, hashToken } from "@/lib/security/tokens";
import { enviarCorreo } from "@/features/correos/enviar";
import RecordatorioCita from "@/emails/recordatorio-cita";
import { ventanaRecordatorios } from "./autorizacion";

export interface ResumenRecordatorios {
  reclamadas: number;
  enviadas: number;
  fallidas: number;
}

/**
 * Envía los recordatorios pendientes. Uso de la service role (justificado):
 * el cron no tiene sesión de usuario y debe ver citas de todos los negocios.
 * Las RPC usadas solo están concedidas a service_role.
 */
export async function enviarRecordatorios(ahora = new Date(), limite = 50): Promise<ResumenRecordatorios> {
  const admin = createAdminClient();
  const { desde, hasta } = ventanaRecordatorios(ahora);
  const { data: citas, error } = await admin.rpc("reclamar_recordatorios", {
    p_desde: desde.toISOString(),
    p_hasta: hasta.toISOString(),
    p_limite: limite,
  });
  if (error) {
    logger.error("No se pudieron reclamar recordatorios", { codigo: error.code });
    throw new Error("reclamar_recordatorios falló");
  }

  const resumen: ResumenRecordatorios = { reclamadas: citas.length, enviadas: 0, fallidas: 0 };
  for (const c of citas) {
    let ok = false;
    // Enlace de gestión nuevo: el token original nunca se guardó en claro.
    const token = generarToken();
    const { error: errorToken } = await admin.rpc("registrar_token_gestion", {
      p_cita_id: c.cita_id,
      p_token_hash: hashToken(token),
    });
    if (!errorToken && c.cliente_email) {
      ok = await enviarCorreo({
        para: c.cliente_email,
        asunto: `Recordatorio: tu cita en ${c.negocio_nombre}`,
        claveIdempotencia: `recordatorio-${c.cita_id}`,
        contenido: RecordatorioCita({
          clienteNombre: c.cliente_nombre,
          negocioNombre: c.negocio_nombre,
          servicioNombre: c.servicio_nombre,
          profesionalNombre: c.profesional_nombre,
          fechaHora: formatearFechaHora(c.inicio, c.negocio_zona_horaria),
          direccion: c.negocio_direccion,
          linkGestion: `${publicEnv.NEXT_PUBLIC_SITE_URL}/reserva/${token}`,
        }),
      });
    }
    if (ok) {
      resumen.enviadas++;
    } else {
      resumen.fallidas++;
      // Se libera para reintentar en la próxima ejecución (la clave de idempotencia evita duplicados en Resend).
      await admin.rpc("liberar_recordatorio", { p_cita_id: c.cita_id });
      logger.warn("Recordatorio no enviado; se reintentará", { citaId: c.cita_id });
    }
  }
  return resumen;
}
