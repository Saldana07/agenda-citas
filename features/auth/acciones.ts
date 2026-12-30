"use server";

import { redirect } from "next/navigation";
import { publicEnv } from "@/lib/env";
import { errorValidacion, fallo, type ResultadoAccion } from "@/lib/acciones";
import { createClient } from "@/lib/supabase/server";
import { destinoSeguro } from "@/lib/security/redireccion";
import { logger } from "@/lib/logger";
import { tieneFactorVerificado } from "@/lib/auth/sesion";
import {
  codigoMfaSchema,
  loginContrasenaSchema,
  magicLinkSchema,
  registroSchema,
  verificarInscripcionMfaSchema,
} from "./esquemas";

const MENSAJE_LOGIN = "Correo o contraseña incorrectos, o la cuenta no está confirmada.";

export async function iniciarSesion(entrada: unknown): Promise<ResultadoAccion> {
  const datos = loginContrasenaSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const { data: sesion, error } = await supabase.auth.signInWithPassword({
    email: datos.data.email,
    password: datos.data.contrasena,
  });
  // Mensaje genérico: no revela si el correo existe.
  if (error) return fallo(MENSAJE_LOGIN);

  const destino = destinoSeguro(datos.data.next);
  // Tras la contraseña la sesión es aal1; si hay un factor verificado, falta el segundo paso.
  if (tieneFactorVerificado(sesion.user)) {
    redirect(`/login/mfa?next=${encodeURIComponent(destino)}`);
  }
  redirect(destino as never);
}

export async function enviarEnlaceMagico(entrada: unknown): Promise<ResultadoAccion> {
  const datos = magicLinkSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const next = destinoSeguro(datos.data.next);
  const { error } = await supabase.auth.signInWithOtp({
    email: datos.data.email,
    options: {
      shouldCreateUser: false,
      emailRedirectTo: `${publicEnv.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error && error.status !== 400 && error.status !== 422) {
    logger.warn("Fallo al enviar enlace mágico", { status: error.status, code: error.code });
  }
  // Respuesta idéntica exista o no la cuenta (evita enumeración de usuarios).
  return { ok: true };
}

export async function registrarse(entrada: unknown): Promise<ResultadoAccion> {
  const datos = registroSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const next = destinoSeguro(datos.data.next, "/panel/onboarding");
  const { error } = await supabase.auth.signUp({
    email: datos.data.email,
    password: datos.data.contrasena,
    options: {
      emailRedirectTo: `${publicEnv.NEXT_PUBLIC_SITE_URL}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    if (error.code === "weak_password")
      return fallo("La contraseña es muy débil o aparece en filtraciones conocidas.");
    if (error.code === "over_email_send_rate_limit")
      return fallo("Demasiados intentos. Espera unos minutos.");
    logger.warn("Fallo en registro", { code: error.code, status: error.status });
  }
  // Mismo mensaje haya o no cuenta previa con ese correo.
  return { ok: true };
}

export async function cerrarSesion() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}

export async function verificarMfa(entrada: unknown, nextCrudo?: string): Promise<ResultadoAccion> {
  const datos = codigoMfaSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const { data: factores, error: errorFactores } = await supabase.auth.mfa.listFactors();
  const totp = factores?.totp.find((f) => f.status === "verified");
  if (errorFactores || !totp) return fallo("No tienes un autenticador configurado.");

  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: totp.id,
    code: datos.data.codigo,
  });
  if (error) return fallo("Código incorrecto o vencido. Intenta de nuevo.");

  redirect(destinoSeguro(nextCrudo) as never);
}

export async function iniciarInscripcionMfa(): Promise<
  ResultadoAccion<{ factorId: string; qr: string; secreto: string }>
> {
  const supabase = await createClient();
  // Limpia inscripciones a medias para no acumular factores sin verificar.
  const { data: factores } = await supabase.auth.mfa.listFactors();
  for (const f of factores?.all ?? []) {
    if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }

  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `Autenticador ${new Date().toISOString().slice(0, 10)}`,
  });
  if (error || !data) return fallo("No fue posible iniciar la configuración de MFA.");
  return { ok: true, datos: { factorId: data.id, qr: data.totp.qr_code, secreto: data.totp.secret } };
}

export async function confirmarInscripcionMfa(entrada: unknown): Promise<ResultadoAccion> {
  const datos = verificarInscripcionMfaSchema.safeParse(entrada);
  if (!datos.success) return errorValidacion(datos.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: datos.data.factorId,
    code: datos.data.codigo,
  });
  if (error) return fallo("Código incorrecto. Revisa la hora de tu teléfono e intenta de nuevo.");
  return { ok: true };
}

export async function eliminarFactorMfa(factorId: unknown): Promise<ResultadoAccion> {
  if (typeof factorId !== "string") return fallo("Factor inválido.");
  const supabase = await createClient();
  // Supabase exige nivel aal2 para quitar un factor verificado.
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) return fallo("Para desactivar MFA debes haber entrado con tu código de verificación.");
  return { ok: true };
}
