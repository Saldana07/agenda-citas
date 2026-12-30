import type { Metadata } from "next";
import Link from "next/link";
import { formatInTimeZone } from "date-fns-tz";
import { es } from "date-fns/locale";
import { CircleAlert, CircleCheck, CircleX, Clock } from "lucide-react";
import { GestionCita } from "@/features/reservas/components/gestion-cita";
import { FilaDato, Grupo } from "@/features/reservas/components/ui-cliente";
import { obtenerCitaPorToken } from "@/features/reservas/server/datos";
import { formatearCOP } from "@/lib/dinero";
import { fechaEnZona, formatearFechaHora, formatearFechaLarga, formatearHora } from "@/lib/fechas";
import { ipCliente } from "@/lib/security/ip";
import { LIMITES, permitir } from "@/lib/security/rate-limit";
import { esFormatoTokenValido } from "@/lib/security/tokens";
import { linkWhatsApp } from "@/lib/whatsapp";
import { fuenteSalon } from "@/lib/fuentes";
import { cn } from "@/lib/utils";

// El token va en la URL: no se envía como Referer ni se indexa.
export const metadata: Metadata = {
  title: "Tu cita",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

const ESTADOS = {
  pendiente: { texto: "Pendiente de confirmación", Icono: Clock, color: "text-[var(--c-txt2)]" },
  confirmada: { texto: "Confirmada", Icono: CircleCheck, color: "text-[var(--c-verde-txt)]" },
  cancelada: { texto: "Cancelada", Icono: CircleX, color: "text-[var(--c-rojo)]" },
  completada: { texto: "Completada", Icono: CircleCheck, color: "text-[var(--c-txt2)]" },
  no_asistio: { texto: "No asistió", Icono: CircleAlert, color: "text-[var(--c-txt2)]" },
} as const;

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

const DIA_MS = 24 * 60 * 60 * 1000;

function faltan(inicio: string, zonaHoraria: string): string | null {
  const hoy = fechaEnZona(new Date(), zonaHoraria);
  const dia = fechaEnZona(new Date(inicio), zonaHoraria);
  const dias = Math.round((Date.parse(dia) - Date.parse(hoy)) / DIA_MS);
  if (dias < 0) return null;
  if (dias === 0) return "es hoy";
  if (dias === 1) return "es mañana";
  return `faltan ${dias} días`;
}

export default async function GestionReserva({ params }: PageProps<"/reserva/[token]">) {
  const { token } = await params;
  if (!esFormatoTokenValido(token)) {
    return <Mensaje titulo="Enlace no válido" texto="El enlace está incompleto. Revisa tu correo." />;
  }
  if (!(await permitir(LIMITES.tokenPorIp, await ipCliente()))) {
    return <Mensaje titulo="Demasiadas solicitudes" texto="Espera unos minutos e intenta de nuevo." />;
  }

  const cita = await obtenerCitaPorToken(token);
  if (!cita) {
    return (
      <Mensaje
        titulo="Este enlace ya no es válido"
        texto="Puede que la cita ya haya pasado, se haya cancelado o reprogramado (cada cambio genera un enlace nuevo)."
      />
    );
  }

  const tz = cita.negocio.zona_horaria;
  const inicio = new Date(cita.inicio);
  const estado = ESTADOS[cita.estado];
  const activa = cita.estado === "pendiente" || cita.estado === "confirmada";
  const cuando = activa ? faltan(cita.inicio, tz) : null;
  const limite = new Date(inicio.getTime() - cita.negocio.politica_cancelacion_horas * 60 * 60 * 1000);
  const whatsapp = cita.negocio.telefono_whatsapp
    ? linkWhatsApp(
        cita.negocio.telefono_whatsapp,
        `Hola ${cita.negocio.nombre}, te escribo por mi cita de ${cita.servicio.nombre} el ${formatearFechaHora(inicio, tz)}${cita.cliente_nombre ? ` (a nombre de ${cita.cliente_nombre})` : ""}.`,
      )
    : null;

  return (
    <main id="contenido" className={cn("cliente", fuenteSalon.variable)} data-tipo={cita.negocio.tipo}>
      <div className="mx-auto grid max-w-xl gap-6 px-4 pt-6 pb-10">
        <p className="px-1 text-[15px] font-semibold text-[var(--c-txt2)]">{cita.negocio.nombre}</p>

        <div className="grid gap-1.5 px-1">
          <h1 className="c-titulo text-[34px] leading-tight font-bold tracking-tight">Tu cita</h1>
          <p className={`inline-flex items-center gap-1.5 text-[15px] font-semibold ${estado.color}`}>
            <estado.Icono aria-hidden="true" className="size-4" />
            {estado.texto}
            {cuando && ` · ${cuando}`}
          </p>
        </div>

        <section aria-label="Fecha y hora" className="c-vidrio flex items-center gap-4 p-4">
          <div aria-hidden="true" className="w-[60px] flex-none rounded-xl bg-[var(--c-relleno)] text-center">
            <div className="pt-1.5 text-xs font-bold text-[var(--c-rojo)] uppercase">
              {formatInTimeZone(inicio, tz, "MMM", { locale: es }).replace(".", "")}
            </div>
            <div className="pb-1.5 text-[28px] font-semibold">{formatInTimeZone(inicio, tz, "d")}</div>
          </div>
          <div className="grid gap-0.5">
            <span className="text-xl font-semibold first-letter:uppercase">
              {formatInTimeZone(inicio, tz, "EEEE", { locale: es })}, {formatearHora(inicio, tz)}
            </span>
            <span className="text-[15px] text-[var(--c-txt2)] first-letter:uppercase">
              {formatearFechaLarga(inicio, tz)} · hasta las {formatearHora(cita.fin, tz)}
            </span>
          </div>
        </section>

        <Grupo className="divide-y divide-[var(--c-linea)]">
          <FilaDato etiqueta="Servicio">{cita.servicio.nombre}</FilaDato>
          <FilaDato etiqueta="Profesional">{cita.profesional.nombre}</FilaDato>
          {cita.cliente_nombre && <FilaDato etiqueta="A nombre de">{cita.cliente_nombre}</FilaDato>}
          {cita.negocio.direccion && <FilaDato etiqueta="Dirección">{cita.negocio.direccion}</FilaDato>}
          <FilaDato etiqueta="Total" fuerte>
            {formatearCOP(cita.precio_cop)}
          </FilaDato>
        </Grupo>

        {cita.puede_modificar ? (
          <GestionCita
            token={token}
            zonaHoraria={tz}
            whatsapp={whatsapp}
            limiteCambios={`hasta el ${formatearFechaHora(limite, tz)}`}
          />
        ) : (
          activa && (
            <Grupo>
              <p className="px-4 py-3 text-[15px] leading-snug">
                Ya no es posible cancelar o reprogramar en línea: el negocio permite cambios hasta{" "}
                {cita.negocio.politica_cancelacion_horas} horas antes.{" "}
                {whatsapp ? (
                  <a
                    href={whatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--c-ac-txt)] underline"
                  >
                    Escríbele por WhatsApp
                  </a>
                ) : (
                  "Comunícate directamente con el negocio."
                )}
              </p>
            </Grupo>
          )
        )}

        <Link
          href={`/${cita.negocio.slug}` as never}
          className="justify-self-center text-[15px] text-[var(--c-ac-txt)] underline-offset-4 hover:underline"
        >
          Reservar otra cita en {cita.negocio.nombre}
        </Link>
      </div>
    </main>
  );
}
