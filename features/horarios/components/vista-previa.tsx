"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { formatInTimeZone } from "date-fns-tz";
import { es } from "date-fns/locale";
import { ExternalLink } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { horariosLibresPanel } from "@/features/agenda/acciones";
import { formatearHora, sumarDias } from "@/lib/fechas";
import { cn } from "@/lib/utils";

interface Props {
  profesionalId: string;
  servicios: { id: string; nombre: string; duracion_min: number }[];
  zonaHoraria: string;
  hoy: string;
  slug: string;
  /** Cambia cuando se guarda el horario, para volver a consultar. */
  version: string;
}

const DIAS = 7;

export function VistaPrevia({ profesionalId, servicios, zonaHoraria, hoy, slug, version }: Props) {
  const [servicioId, setServicioId] = useState(servicios[0]?.id ?? "");
  const [fecha, setFecha] = useState(hoy);
  const [resultado, setResultado] = useState<{ clave: string; horas: string[]; error?: string } | null>(null);
  const [cargando, iniciar] = useTransition();
  const clave = `${profesionalId}|${servicioId}|${fecha}|${version}`;

  useEffect(() => {
    if (!servicioId) return;
    let vigente = true;
    iniciar(async () => {
      const r = await horariosLibresPanel({ profesionalId, servicioId, fecha, comoCliente: true });
      if (vigente) setResultado(r.ok ? { clave, horas: r.datos } : { clave, horas: [], error: r.error });
    });
    return () => {
      vigente = false;
    };
  }, [clave, profesionalId, servicioId, fecha]);

  if (servicios.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Este profesional no tiene servicios asignados, así que los clientes no pueden reservar con él.
        Asígnale servicios en su ficha.
      </p>
    );
  }

  const vigente = resultado?.clave === clave ? resultado : null;
  const dias = Array.from({ length: DIAS }, (_, i) => sumarDias(hoy, i));
  const etiqueta = (f: string, formato: string) =>
    formatInTimeZone(new Date(`${f}T12:00:00Z`), "UTC", formato, { locale: es });

  return (
    <div className="grid gap-4">
      <label className="grid gap-1.5 text-sm font-medium">
        Servicio
        <select
          value={servicioId}
          onChange={(e) => setServicioId(e.target.value)}
          className="h-9 rounded-md border border-input bg-background px-2 text-sm font-normal"
        >
          {servicios.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre} ({s.duracion_min} min)
            </option>
          ))}
        </select>
      </label>

      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Día</legend>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {dias.map((f) => (
            <label
              key={f}
              className={cn(
                "flex min-w-12 cursor-pointer flex-col items-center rounded-md border px-2 py-1.5 text-xs capitalize",
                "hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
              )}
            >
              <input
                type="radio"
                name="vista-previa-dia"
                className="sr-only"
                checked={f === fecha}
                onChange={() => setFecha(f)}
                aria-label={etiqueta(f, "EEEE d 'de' MMMM")}
              />
              <span aria-hidden="true">{f === hoy ? "Hoy" : etiqueta(f, "EEE")}</span>
              <span aria-hidden="true" className="text-base font-semibold">
                {etiqueta(f, "d")}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div aria-busy={cargando} className="grid gap-2">
        <p role="status" className="text-sm text-muted-foreground">
          {cargando || !vigente
            ? "Buscando horarios…"
            : vigente.error
              ? vigente.error
              : vigente.horas.length === 0
                ? "Ese día el cliente no verá horarios disponibles."
                : `El cliente verá ${vigente.horas.length} horarios:`}
        </p>
        {cargando || !vigente ? (
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-8" />
            ))}
          </div>
        ) : (
          vigente.horas.length > 0 && (
            <ul className="grid grid-cols-4 gap-1.5">
              {vigente.horas.map((h) => (
                <li key={h} className="rounded-md bg-muted py-1.5 text-center text-sm tabular-nums">
                  {formatearHora(h, zonaHoraria)}
                </li>
              ))}
            </ul>
          )
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        Se calcula con el horario guardado, los bloqueos del profesional, las citas ya agendadas y la
        antelación mínima de tu negocio.
      </p>
      <Link
        href={`/${slug}` as never}
        target="_blank"
        className="inline-flex items-center gap-1 text-sm underline-offset-4 hover:underline"
      >
        Ver mi página de reservas
        <ExternalLink aria-hidden="true" className="size-3.5" />
      </Link>
    </div>
  );
}
