import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PantallaCentrada } from "@/components/pantalla-centrada";
import { AceptarInvitacion } from "@/features/miembros/components/aceptar-invitacion";
import { obtenerUsuario } from "@/lib/auth/sesion";
import { esFormatoTokenValido } from "@/lib/security/tokens";

export const metadata: Metadata = { title: "Invitación al equipo", referrer: "no-referrer" };

export default async function Invitacion({ params }: PageProps<"/invitacion/[token]">) {
  const { token } = await params;
  if (!esFormatoTokenValido(token)) {
    return (
      <PantallaCentrada titulo="Invitación no válida">
        <p className="text-sm">El enlace está incompleto o no es válido.</p>
      </PantallaCentrada>
    );
  }
  const usuario = await obtenerUsuario();
  if (!usuario) redirect(`/login?next=${encodeURIComponent(`/invitacion/${token}`)}`);

  return (
    <PantallaCentrada
      titulo="Te invitaron a un equipo"
      descripcion={`Vas a unirte con la cuenta ${usuario.email}. La invitación debe haber sido enviada a este correo.`}
    >
      <AceptarInvitacion token={token} />
    </PantallaCentrada>
  );
}
