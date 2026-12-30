import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { AsistenteReserva } from "@/features/reservas/components/asistente-reserva";
import { obtenerNegocioPublico } from "@/features/reservas/server/datos";
import { publicEnv } from "@/lib/env";
import { fuenteSalon } from "@/lib/fuentes";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const datos = await obtenerNegocioPublico(slug);
  if (!datos) return { title: "Negocio no encontrado", robots: { index: false } };
  return {
    title: `Reserva en ${datos.negocio.nombre}`,
    description: `Agenda tu cita en ${datos.negocio.nombre} en línea, sin crear cuenta.`,
  };
}

export default async function PaginaNegocio({ params }: PageProps<"/[slug]">) {
  const { slug } = await params;
  const datos = await obtenerNegocioPublico(slug);
  if (!datos) notFound();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <main id="contenido" className={cn("cliente", fuenteSalon.variable)} data-tipo={datos.negocio.tipo}>
      <AsistenteReserva
        datos={datos}
        turnstileSiteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
        nonce={nonce}
      />
    </main>
  );
}
