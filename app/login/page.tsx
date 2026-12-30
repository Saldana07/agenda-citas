import type { Metadata } from "next";
import { PantallaCentrada } from "@/components/pantalla-centrada";
import { FormularioLogin } from "@/features/auth/components/formulario-login";
import { destinoSeguro } from "@/lib/security/redireccion";

export const metadata: Metadata = { title: "Entrar" };

export default async function Login({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  const destino = destinoSeguro(typeof next === "string" ? next : undefined);
  return (
    <PantallaCentrada titulo="Entrar a tu panel" descripcion="Gestiona la agenda de tu negocio.">
      {error === "enlace" && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          El enlace no es válido o ya venció. Solicita uno nuevo.
        </p>
      )}
      <FormularioLogin next={destino} />
    </PantallaCentrada>
  );
}
