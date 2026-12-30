import "server-only";
import { publicEnv } from "@/lib/env";
import { formatearFechaLarga } from "@/lib/fechas";
import { logger } from "@/lib/logger";
import { generarToken, hashToken } from "@/lib/security/tokens";
import { createAdminClient } from "@/lib/supabase/admin";
import { enviarCorreo } from "@/features/correos/enviar";
import AvisoListaEspera from "@/emails/aviso-lista-espera";

export const linkListaEspera = (token: string) => `${publicEnv.NEXT_PUBLIC_SITE_URL}/espera/${token}`;

/**
 * Avisa a la lista de espera de los turnos liberados (cancelaciones y citas
 * movidas). Lo llaman las acciones que liberan turnos (con `after`, sin hacer
 * esperar a quien canceló) y el cron, como respaldo. Nunca lanza.
 *
 * Service role (justificado): procesa huecos de cualquier negocio y las RPC
 * solo están concedidas a service_role.
 */
export async function procesarListaEspera(): Promise<{ avisados: number; sinCorreo: number }> {
  const resumen = { avisados: 0, sinCorreo: 0 };
  try {
    const admin = createAdminClient();
    const { data: avisos, error } = await admin.rpc("procesar_huecos_lista_espera", { p_limite: 20 });
    if (error) {
      logger.error("procesar_huecos_lista_espera falló", { codigo: error.code });
      return resumen;
    }

    for (const a of avisos ?? []) {
      // Sin correo, queda "por avisar": el negocio le escribe por WhatsApp desde el panel.
      if (!a.cliente_email) {
        resumen.sinCorreo++;
        continue;
      }
      const token = generarToken();
      const { error: errorToken } = await admin.rpc("registrar_aviso_lista_espera", {
        p_entrada_id: a.entrada_id,
        p_token_hash: hashToken(token),
      });
      if (errorToken) {
        logger.error("registrar_aviso_lista_espera falló", { codigo: errorToken.code });
        continue;
      }
      const enviado = await enviarCorreo({
        para: a.cliente_email,
        asunto: `Se liberó un turno en ${a.negocio_nombre}`,
        claveIdempotencia: `lista-espera-${a.entrada_id}-${hashToken(token).slice(0, 12)}`,
        contenido: AvisoListaEspera({
          clienteNombre: a.cliente_nombre,
          negocioNombre: a.negocio_nombre,
          servicioNombre: a.servicio_nombre,
          profesionalNombre: a.profesional_nombre,
          fecha: formatearFechaLarga(`${a.fecha}T17:00:00Z`, "UTC"),
          linkTomar: linkListaEspera(token),
        }),
      });
      if (enviado) resumen.avisados++;
      else {
        // No llegó el correo: vuelve a "por avisar" para que el negocio lo haga.
        await admin.from("lista_espera").update({ estado: "por_avisar" }).eq("id", a.entrada_id);
        resumen.sinCorreo++;
      }
    }
  } catch (e) {
    logger.error("Fallo procesando la lista de espera", {
      error: e instanceof Error ? e.message : "desconocido",
    });
  }
  return resumen;
}
