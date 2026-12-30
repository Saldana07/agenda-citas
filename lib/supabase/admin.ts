import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import type { Database } from "@/lib/database.types";

/**
 * Cliente con la service role key. SOLO SERVIDOR.
 *
 * Uso permitido (y únicamente para invocar RPC que solo concede EXECUTE a
 * service_role, nunca para leer/escribir tablas saltándose RLS):
 *   - crear_reserva_publica (después de Turnstile + rate limiting)
 *   - obtener/cancelar/reprogramar_cita_por_token
 *   - reclamar_recordatorios / liberar_recordatorio / registrar_token_gestion (cron)
 *
 * Si un problema de permisos parece "arreglarse" con este cliente, la solución
 * correcta es corregir la política RLS, no usar este cliente.
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
