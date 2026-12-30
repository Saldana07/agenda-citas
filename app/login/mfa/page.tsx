import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PantallaCentrada } from "@/components/pantalla-centrada";
import { FormularioMfa } from "@/features/auth/components/formulario-mfa";
import { obtenerNivelMfa, requerirUsuario } from "@/lib/auth/sesion";
import { destinoSeguro } from "@/lib/security/redireccion";

export const metadata: Metadata = { title: "Verificación en dos pasos" };

export default async function Mfa({ searchParams }: PageProps<"/login/mfa">) {
  await requerirUsuario("/login/mfa");
  const { next } = await searchParams;
  const destino = destinoSeguro(typeof next === "string" ? next : undefined);

  const nivel = await obtenerNivelMfa();
  if (!nivel?.falta) redirect(destino as never);

  return (
    <PantallaCentrada
      titulo="Verificación en dos pasos"
      descripcion="Escribe el código de tu app autenticadora."
    >
      <FormularioMfa next={destino} />
    </PantallaCentrada>
  );
}
