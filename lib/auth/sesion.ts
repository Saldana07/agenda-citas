import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Enums, Tables } from "@/lib/database.types";

export type Rol = Enums<"rol_miembro">;
export const COOKIE_NEGOCIO = "negocio_activo";

/**
 * Usuario autenticado validado contra el servidor de Auth (getUser), nunca
 * solo con getSession(). Se memoiza por petición.
 */
export const obtenerUsuario = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
});

export async function requerirUsuario(next = "/panel") {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect(`/login?next=${encodeURIComponent(next)}`);
  return usuario;
}

/**
 * Nivel MFA de la sesión. No usa `mfa.getAuthenticatorAssuranceLevel()` porque
 * lee la sesión de la cookie sin verificar: el nivel actual sale del claim
 * `aal` de un JWT verificado (getClaims) y el requerido de los factores que
 * devuelve el servidor de Auth (getUser).
 */
export const obtenerNivelMfa = cache(async () => {
  const usuario = await obtenerUsuario();
  if (!usuario) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const actual = !error && data?.claims.aal === "aal2" ? "aal2" : "aal1";
  const requerido = tieneFactorVerificado(usuario) ? "aal2" : "aal1";
  return { actual, requerido, falta: requerido === "aal2" && actual !== "aal2" } as const;
});

export function tieneFactorVerificado(usuario: { factors?: { status: string }[] | null }): boolean {
  return (usuario.factors ?? []).some((f) => f.status === "verified");
}

/** Si el usuario tiene MFA configurado, la sesión debe estar en aal2. */
export async function requerirNivelMfa() {
  const nivel = await obtenerNivelMfa();
  if (nivel?.falta) redirect("/login/mfa?next=/panel");
}

export type NegocioPanel = Pick<
  Tables<"negocios">,
  | "id"
  | "nombre"
  | "slug"
  | "tipo"
  | "zona_horaria"
  | "telefono_whatsapp"
  | "direccion"
  | "logo_url"
  | "politica_cancelacion_horas"
  | "antelacion_minima_min"
  | "activo"
>;

export interface Membresia {
  miembroId: string;
  rol: Rol;
  negocio: NegocioPanel;
}

export const obtenerMembresias = cache(async (): Promise<Membresia[]> => {
  const usuario = await obtenerUsuario();
  if (!usuario) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("miembros")
    .select(
      "id, rol, negocios!inner(id, nombre, slug, tipo, zona_horaria, telefono_whatsapp, direccion, logo_url, politica_cancelacion_horas, antelacion_minima_min, activo)",
    )
    .eq("user_id", usuario.id)
    .eq("activo", true)
    .order("created_at");
  if (error || !data) return [];
  return data.map((m) => ({ miembroId: m.id, rol: m.rol, negocio: m.negocios }));
});

export interface ContextoPanel extends Membresia {
  usuarioId: string;
  email: string;
  membresias: Membresia[];
}

/**
 * Contexto del panel: usuario + negocio activo + rol. El negocio activo se
 * elige por cookie, pero SIEMPRE se valida contra las membresías reales.
 * La autorización efectiva la hace RLS en la base de datos.
 */
export const obtenerContextoPanel = cache(async (): Promise<ContextoPanel> => {
  const usuario = await requerirUsuario();
  // Las Server Actions y Route Handlers no pasan por el layout del panel:
  // la exigencia de MFA (aal2) se aplica aquí, que todos usan.
  await requerirNivelMfa();
  const membresias = await obtenerMembresias();
  if (membresias.length === 0) redirect("/panel/onboarding");

  const elegido = (await cookies()).get(COOKIE_NEGOCIO)?.value;
  const activa = membresias.find((m) => m.negocio.id === elegido) ?? membresias[0]!;
  return { ...activa, usuarioId: usuario.id, email: usuario.email ?? "", membresias };
});

/** Permisos de la interfaz (la base de datos los vuelve a exigir con RLS). */
export const permisos = {
  gestionarCatalogo: (rol: Rol) => rol === "owner" || rol === "admin",
  gestionarClientes: (rol: Rol) => rol === "owner" || rol === "admin",
  gestionarMiembros: (rol: Rol) => rol === "owner" || rol === "admin",
  editarNegocio: (rol: Rol) => rol === "owner" || rol === "admin",
  verAuditoria: (rol: Rol) => rol === "owner" || rol === "admin",
  invitarRol: (rol: Rol, invitado: Rol) =>
    rol === "owner" ? invitado !== "owner" : rol === "admin" && invitado === "staff",
};

export async function requerirPermiso(verificar: (rol: Rol) => boolean) {
  const ctx = await obtenerContextoPanel();
  if (!verificar(ctx.rol)) redirect("/panel/agenda");
  return ctx;
}
