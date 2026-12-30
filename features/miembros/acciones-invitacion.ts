"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { fallo, type ResultadoAccion } from "@/lib/acciones";
import { COOKIE_NEGOCIO, requerirUsuario } from "@/lib/auth/sesion";
import { createClient } from "@/lib/supabase/server";
import { mensajeDeError } from "@/lib/errores";
import { esFormatoTokenValido, hashToken } from "@/lib/security/tokens";

export async function aceptarInvitacion(token: unknown): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (typeof token !== "string" || !esFormatoTokenValido(token))
    return fallo(mensajeDeError({ message: "invitacion_invalida" }));

  const supabase = await createClient();
  const { data: negocioId, error } = await supabase.rpc("aceptar_invitacion", {
    p_token_hash: hashToken(token),
  });
  if (error || !negocioId) return fallo(mensajeDeError(error));

  (await cookies()).set(COOKIE_NEGOCIO, negocioId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/panel",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/panel/agenda");
}
