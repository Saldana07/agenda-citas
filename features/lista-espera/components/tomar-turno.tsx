"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { Check } from "lucide-react";
import { OpcionRadio } from "@/components/opcion-radio";
import { formatearHora } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import type { ReservaCreada } from "@/features/reservas/server/acciones";
import { botonCapsula, FilaDato, Grupo } from "@/features/reservas/components/ui-cliente";
import { tomarTurno } from "../server/acciones";

export function TomarTurno({
  token,
  horarios,
  zonaHoraria,
}: {
  token: string;
  horarios: string[];
  zonaHoraria: string;
}) {
  const router = useRouter();
  const [elegido, setElegido] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reserva, setReserva] = useState<ReservaCreada | null>(null);
  const [pendiente, iniciar] = useTransition();

  if (reserva) {
    return (
      <div role="status" className="c-escalonado grid gap-5">
        <div className="flex flex-col items-center gap-3 text-center">
          <span
            aria-hidden="true"
            className="c-pop grid size-16 place-items-center rounded-full bg-[var(--c-verde)] text-white"
          >
            <Check className="size-9" strokeWidth={2.8} />
          </span>
          <h2 className="c-titulo text-2xl font-bold">¡El turno es tuyo!</h2>
          <p className="text-[var(--c-txt2)]">
            {reserva.correoEnviado
              ? "Te enviamos la confirmación a tu correo."
              : "Guarda el enlace de tu cita."}
          </p>
        </div>
        <Grupo className="divide-y divide-[var(--c-linea)]">
          <FilaDato etiqueta="Servicio">{reserva.servicio}</FilaDato>
          <FilaDato etiqueta="Profesional">{reserva.profesional}</FilaDato>
          <FilaDato etiqueta="Cuándo">
            <span className="first-letter:uppercase">{reserva.fechaHora}</span>
          </FilaDato>
          <FilaDato etiqueta="Total" fuerte>
            {reserva.precio}
          </FilaDato>
        </Grupo>
        <Link
          href={`/reserva/${reserva.token}` as never}
          className="c-vidrio inline-flex h-[50px] items-center justify-center rounded-full! text-[17px] font-semibold text-[var(--c-ac-txt)]"
        >
          Ver o cambiar mi cita
        </Link>
      </div>
    );
  }

  const reservar = () =>
    iniciar(async () => {
      if (!elegido) return setError("Elige una hora.");
      setError(null);
      const r = await tomarTurno({ token, inicio: elegido });
      if (r.ok) return setReserva(r.datos);
      setError(r.error);
      setElegido(null);
      router.refresh(); // Puede que otra persona lo haya tomado: se recargan los turnos.
    });

  return (
    <div className="grid gap-4">
      <fieldset className="grid gap-2">
        <legend className="mb-2 px-1 text-xl font-bold">Turnos libres</legend>
        <div className="grid grid-cols-4 gap-2">
          {horarios.map((h) => (
            <OpcionRadio
              key={h}
              name="turno"
              value={h}
              checked={elegido === h}
              onChange={setElegido}
              etiqueta={formatearHora(h, zonaHoraria)}
              className="c-vidrio grid h-11 place-items-center rounded-[10px]! text-base font-medium tabular-nums has-checked:border-[var(--c-ac)] has-checked:bg-[var(--c-ac)] has-checked:text-white"
            >
              {formatInTimeZone(new Date(h), zonaHoraria, "h:mm")}
            </OpcionRadio>
          ))}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="px-1 text-sm text-[var(--c-rojo)]">
          {error}
        </p>
      )}
      <button type="button" disabled={pendiente} onClick={reservar} className={cn(botonCapsula, "w-full")}>
        {pendiente
          ? "Reservando…"
          : elegido
            ? `Reservar a las ${formatearHora(elegido, zonaHoraria)}`
            : "Elige una hora"}
      </button>
    </div>
  );
}
