import type { Metadata } from "next";
import { PantallaCentrada } from "@/components/pantalla-centrada";
import { FormularioRegistro } from "@/features/auth/components/formulario-registro";
import { destinoSeguro } from "@/lib/security/redireccion";

export const metadata: Metadata = { title: "Crear cuenta" };

export default async function Registro({ searchParams }: PageProps<"/registro">) {
  const { next } = await searchParams;
  return (
    <PantallaCentrada
      titulo="Crea tu cuenta"
      descripcion="Para el equipo del negocio. Tus clientes no necesitan cuenta."
    >
      <FormularioRegistro
        next={destinoSeguro(typeof next === "string" ? next : undefined, "/panel/onboarding")}
      />
    </PantallaCentrada>
  );
}
