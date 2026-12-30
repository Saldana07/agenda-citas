import type { Metadata } from "next";
import { PantallaCentrada } from "@/components/pantalla-centrada";
import { FormularioOnboarding } from "@/features/negocio/components/formulario-onboarding";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Crea tu negocio" };

export default function Onboarding() {
  return (
    <PantallaCentrada
      titulo="Crea tu negocio"
      descripcion="Quedarás como dueño (owner). Luego podrás invitar a tu equipo."
    >
      <FormularioOnboarding sitio={publicEnv.NEXT_PUBLIC_SITE_URL} />
    </PantallaCentrada>
  );
}
