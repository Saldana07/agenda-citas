import { createClient } from "@supabase/supabase-js";

// En local las claves están en .env.local; en CI vienen como variables de entorno.
try {
  process.loadEnvFile(".env.local");
} catch {
  // sin archivo: se usan las variables del entorno
}

/**
 * Cliente con service role SOLO para preparar y limpiar datos de prueba.
 * Nunca se usa para verificar permisos: eso lo hacen la app y pgTAP.
 */
export function adminPruebas() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave)
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY para las e2e.");
  return createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const BARBERIA_ID = "22222222-2222-4222-8222-222222222222";
export const ANDRES_ID = "33333333-3333-4333-8333-333333333301";
export const BARBA_ID = "44444444-4444-4444-8444-444444444402";
