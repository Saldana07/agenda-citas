"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Campo } from "@/components/formulario/campo";
import { formatearFechaHora } from "@/lib/fechas";
import { agregarBloqueo, eliminarBloqueo } from "../acciones";
import { bloqueoSchema } from "../esquemas";

interface Bloqueo {
  id: string;
  inicio: string;
  fin: string;
  motivo: string | null;
}

export function BloqueosProfesional({
  profesionalId,
  bloqueos,
  zonaHoraria,
}: {
  profesionalId: string;
  bloqueos: Bloqueo[];
  zonaHoraria: string;
}) {
  const [pendiente, iniciar] = useTransition();
  const form = useForm<z.input<typeof bloqueoSchema>, unknown, z.output<typeof bloqueoSchema>>({
    mode: "onTouched",
    resolver: zodResolver(bloqueoSchema),
    defaultValues: { inicio: "", fin: "", motivo: "" },
  });
  const e = form.formState.errors;

  return (
    <div className="grid gap-4">
      {bloqueos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin bloqueos próximos.</p>
      ) : (
        <ul className="grid gap-2">
          {bloqueos.map((b) => (
            <li
              key={b.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
            >
              <span>
                <span className="capitalize">{formatearFechaHora(b.inicio, zonaHoraria)}</span> →{" "}
                <span className="capitalize">{formatearFechaHora(b.fin, zonaHoraria)}</span>
                {b.motivo && <span className="text-muted-foreground"> · {b.motivo}</span>}
              </span>
              <Button
                size="sm"
                variant="ghost"
                disabled={pendiente}
                onClick={() =>
                  iniciar(async () => {
                    const r = await eliminarBloqueo(b.id, profesionalId);
                    if (!r.ok) toast.error(r.error);
                  })
                }
              >
                Quitar
              </Button>
            </li>
          ))}
        </ul>
      )}
      <form
        noValidate
        className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
        onSubmit={form.handleSubmit(() =>
          iniciar(async () => {
            const r = await agregarBloqueo(profesionalId, form.getValues());
            if (r.ok) {
              toast.success("Bloqueo agregado.");
              form.reset();
            } else toast.error(r.error);
          }),
        )}
      >
        <Campo id="bloqueo-inicio" etiqueta="Desde" error={e.inicio?.message}>
          <Input id="bloqueo-inicio" type="datetime-local" step={900} {...form.register("inicio")} />
        </Campo>
        <Campo id="bloqueo-fin" etiqueta="Hasta" error={e.fin?.message}>
          <Input id="bloqueo-fin" type="datetime-local" step={900} {...form.register("fin")} />
        </Campo>
        <Campo id="bloqueo-motivo" etiqueta="Motivo">
          <Input
            id="bloqueo-motivo"
            placeholder="Vacaciones, almuerzo…"
            maxLength={200}
            {...form.register("motivo")}
          />
        </Campo>
        <Button type="submit" variant="outline" disabled={pendiente}>
          Agregar
        </Button>
      </form>
    </div>
  );
}
