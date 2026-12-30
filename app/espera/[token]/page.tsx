import type { Metadata } from "next";
import Link from "next/link";
import { Bell, Sparkles } from "lucide-react";
import { FilaDato, Grupo } from "@/features/reservas/components/ui-cliente";
import { obtenerHorariosLibres } from "@/features/reservas/server/datos";
import { obtenerEntradaPorToken } from "@/features/lista-espera/server/datos";
import { SalirLista } from "@/features/lista-espera/components/salir-lista";
import { TomarTurno } from "@/features/lista-espera/components/tomar-turno";
import { FRANJAS } from "@/features/lista-espera/esquemas";
import { formatearCOP } from "@/lib/dinero";
import { formatearFechaLarga } from "@/lib/fechas";
import { fuenteSalon } from "@/lib/fuentes";
import { ipCliente } from "@/lib/security/ip";
import { LIMITES, permitir } from "@/lib/security/rate-limit";
import { esFormatoTokenValido } from "@/lib/security/tokens";
import { cn } from "@/lib/utils";

// El token va en la URL: no se envía como Referer ni se indexa.
export const metadata: Metadata = {
  title: "Lista de espera",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

function Mensaje({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <main id="contenido" className="cliente grid place-items-center px-6">
      <div className="c-vidrio grid max-w-md gap-2 px-6 py-8 text-center">
        <h1 className="text-2xl font-bold">{titulo}</h1>
        <p className="text-[var(--c-txt2)]">{texto}</p>
      </div>
    </main>
  );
}

export default async function PaginaListaEspera({ params }: PageProps<"/espera/[token]">) {
  const { token } = await params;
  if (!esFormatoTokenValido(token)) {
    return (
      <Mensaje
        titulo="Enlace no válido"
        texto="El enlace está incompleto. Revisa el mensaje que recibiste."
      />
    );
  }
  if (!(await permitir(LIMITES.tokenPorIp, await ipCliente()))) {
    return <Mensaje titulo="Demasiadas solicitudes" texto="Espera unos minutos e intenta de nuevo." />;
  }

  const e = await obtenerEntradaPorToken(token);
  if (!e) {
    return (
      <Mensaje
        titulo="Este enlace ya no es válido"
        texto="Puede que ya hayas reservado, que hayas salido de la lista o que el día ya haya pasado."
      />
    );
  }
  if (e.vencida) {
    return <Mensaje titulo="Este día ya pasó" texto="Tu solicitud de lista de espera venció." />;
  }

  const horarios = await obtenerHorariosLibres({
    slug: e.negocio.slug,
    servicioId: e.servicio.id,
    profesionalId: e.profesional?.id ?? null,
    fecha: e.fecha,
  });
  const fechaTexto = formatearFechaLarga(`${e.fecha}T17:00:00Z`, "UTC");
  const avisado = e.estado === "avisado" || e.estado === "por_avisar";
  const titulo =
    horarios.length === 0
      ? "Estás en la lista de espera"
      : avisado
        ? "¡Se liberó un turno!"
        : "¡Hay turnos disponibles!";
  const Icono = horarios.length === 0 ? Bell : Sparkles;
  const primerNombre = e.cliente_nombre.trim().split(/\s+/)[0] ?? e.cliente_nombre;

  return (
    <main id="contenido" className={cn("cliente", fuenteSalon.variable)} data-tipo={e.negocio.tipo}>
      <div className="mx-auto grid max-w-xl gap-6 px-4 pt-6 pb-10">
        <p className="px-1 text-[15px] font-semibold text-[var(--c-txt2)]">{e.negocio.nombre}</p>

        <div className="grid gap-2 px-1">
          <span
            aria-hidden="true"
            className="grid size-12 place-items-center rounded-full bg-[var(--c-ac)] text-white"
          >
            <Icono className="size-6" />
          </span>
          <h1 className="c-titulo text-[30px] leading-tight font-bold tracking-tight">{titulo}</h1>
          <p className="text-[var(--c-txt2)]">
            {horarios.length === 0
              ? `Hola ${primerNombre}. Si alguien cancela, te avisamos para que tomes el turno.`
              : `Hola ${primerNombre}. Elige una hora y es tuya; quien confirme primero se queda con el turno.`}
          </p>
        </div>

        <Grupo titulo="Tu solicitud" idTitulo="titulo-solicitud" className="divide-y divide-[var(--c-linea)]">
          <FilaDato etiqueta="Servicio">{e.servicio.nombre}</FilaDato>
          <FilaDato etiqueta="Profesional">{e.profesional?.nombre ?? "Cualquiera"}</FilaDato>
          <FilaDato etiqueta="Día">
            <span className="first-letter:uppercase">{fechaTexto}</span>
          </FilaDato>
          <FilaDato etiqueta="Hora">{FRANJAS.find((f) => f.valor === e.franja)?.nombre}</FilaDato>
          <FilaDato etiqueta="Precio" fuerte>
            {formatearCOP(e.servicio.precio_cop)}
          </FilaDato>
        </Grupo>

        {horarios.length > 0 && (
          <TomarTurno
            token={token}
            horarios={horarios.map((h) => h.inicio)}
            zonaHoraria={e.negocio.zona_horaria}
          />
        )}

        <SalirLista token={token} />

        <Link
          href={`/${e.negocio.slug}` as never}
          className="justify-self-center text-[15px] text-[var(--c-ac-txt)] underline-offset-4 hover:underline"
        >
          Ver otros días en {e.negocio.nombre}
        </Link>
      </div>
    </main>
  );
}
