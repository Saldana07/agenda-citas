import { requerirNivelMfa, requerirUsuario } from "@/lib/auth/sesion";

/**
 * Todo /panel exige usuario válido (además del proxy) y, si el usuario tiene
 * MFA activado, sesión verificada con el segundo factor (aal2).
 * Las Server Actions repiten esta verificación en obtenerContextoPanel().
 */
export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  await requerirUsuario();
  await requerirNivelMfa();
  return <>{children}</>;
}
