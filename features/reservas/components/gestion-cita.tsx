"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronRight, MessageCircle, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatearFechaHora } from "@/lib/fechas";
import { cn } from "@/lib/utils";
import {
  cancelarReserva,
  consultarDisponibilidadReprogramacion,
  reprogramarReserva,
} from "../server/acciones";
import type { HorarioLibre } from "../tipos";
import { SelectorHorario } from "./selector-horario";
import { BarraInferior, botonCapsula, Grupo, IconoCuadro } from "./ui-cliente";

interface Props {
  token: string;
  zonaHoraria: string;
  /** Link wa.me con el mensaje ya escrito, si el negocio tiene WhatsApp. */
  whatsapp: string | null;
  /** Texto de la política, p. ej. "hasta el domingo 13, 10:30 a. m.". */
  limiteCambios: string;
}

const claseFila =
  "flex w-full items-center gap-3.5 px-4 py-2.5 text-left text-[17px] hover:bg-[var(--c-relleno)] focus-visible:-outline-offset-2";

export function GestionCita({ token, zonaHoraria, whatsapp, limiteCambios }: Props) {
  const router = useRouter();
  const [pendiente, iniciar] = useTransition();
  const [reprogramando, setReprogramando] = useState(false);
  const [horario, setHorario] = useState<HorarioLibre | null>(null);

  const cancelar = () =>
    iniciar(async () => {
      const r = await cancelarReserva(token);
      if (r.ok) {
        toast.success("Tu cita fue cancelada.");
        router.refresh();
      } else toast.error(r.error);
    });

  const reprogramar = () =>
    iniciar(async () => {
      if (!horario) return;
      const r = await reprogramarReserva({ token, nuevoInicio: horario.inicio });
      if (r.ok) {
        toast.success("Tu cita fue reprogramada. Este es tu nuevo enlace: guárdalo.");
        router.replace(`/reserva/${r.datos.token}` as never);
      } else toast.error(r.error);
    });

  if (reprogramando) {
    return (
      <div className="grid gap-5 pb-36">
        <h2 className="px-1 text-xl font-bold">Elige el nuevo horario</h2>
        <SelectorHorario
          zonaHoraria={zonaHoraria}
          clave={token}
          seleccionado={horario}
          onSeleccionar={setHorario}
          consultar={(fecha) => consultarDisponibilidadReprogramacion({ token, fecha })}
        />
        <BarraInferior>
          <button
            type="button"
            onClick={() => setReprogramando(false)}
            className="h-[50px] rounded-full px-4 text-[17px] text-[var(--c-ac-txt)]"
          >
            Volver
          </button>
          <button
            type="button"
            disabled={!horario || pendiente}
            onClick={reprogramar}
            className={cn(botonCapsula, "min-w-0 flex-1 px-4")}
          >
            <span className="truncate">
              {horario ? `Mover a ${formatearFechaHora(horario.inicio, zonaHoraria)}` : "Elige un horario"}
            </span>
          </button>
        </BarraInferior>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <Grupo
        className="divide-y divide-[var(--c-linea)]"
        nota={`Puedes cancelar o reprogramar sin costo ${limiteCambios}${limiteCambios.endsWith(".") ? "" : "."}`}
      >
        <button type="button" className={claseFila} onClick={() => setReprogramando(true)}>
          <IconoCuadro color="var(--c-ac)">
            <RotateCw className="size-[17px]" />
          </IconoCuadro>
          <span className="flex-1">Reprogramar</span>
          <ChevronRight aria-hidden="true" className="size-4 text-[var(--c-apagado)]" strokeWidth={3} />
        </button>
        {whatsapp && (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={claseFila}>
            <IconoCuadro color="var(--c-verde)">
              <MessageCircle className="size-[17px]" />
            </IconoCuadro>
            <span className="flex-1">Escribir por WhatsApp</span>
            <ChevronRight aria-hidden="true" className="size-4 text-[var(--c-apagado)]" strokeWidth={3} />
          </a>
        )}
      </Grupo>

      <Grupo nota="Este enlace es personal y deja de funcionar al cancelar o reprogramar.">
        <Dialog>
          <DialogTrigger asChild>
            <button
              type="button"
              className="h-[50px] w-full text-[17px] text-[var(--c-rojo)] hover:bg-[var(--c-relleno)] focus-visible:-outline-offset-2"
            >
              Cancelar cita
            </button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>¿Cancelar tu cita?</DialogTitle>
              <DialogDescription>
                Esta acción no se puede deshacer. El horario quedará libre para otra persona.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">No, mantenerla</Button>
              </DialogClose>
              <Button variant="destructive" disabled={pendiente} onClick={cancelar}>
                Sí, cancelar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Grupo>
    </div>
  );
}
