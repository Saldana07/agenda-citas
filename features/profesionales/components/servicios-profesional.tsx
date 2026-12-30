"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { asignarServicios } from "../acciones";

export function ServiciosProfesional({
  profesionalId,
  servicios,
  asignados,
}: {
  profesionalId: string;
  servicios: { id: string; nombre: string; activo: boolean }[];
  asignados: string[];
}) {
  const [seleccion, setSeleccion] = useState(new Set(asignados));
  const [pendiente, iniciar] = useTransition();

  if (servicios.length === 0) return <p className="text-sm text-muted-foreground">Primero crea servicios.</p>;

  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await asignarServicios(profesionalId, { servicioIds: [...seleccion] });
          if (r.ok) toast.success("Servicios actualizados.");
          else toast.error(r.error);
        });
      }}
    >
      <fieldset className="grid gap-2">
        <legend className="sr-only">Servicios que presta</legend>
        {servicios.map((s) => (
          <label key={s.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4"
              checked={seleccion.has(s.id)}
              onChange={(e) => {
                const nueva = new Set(seleccion);
                if (e.target.checked) nueva.add(s.id);
                else nueva.delete(s.id);
                setSeleccion(nueva);
              }}
            />
            {s.nombre}
            {!s.activo && <span className="text-muted-foreground">(inactivo)</span>}
          </label>
        ))}
      </fieldset>
      <Button type="submit" variant="outline" disabled={pendiente} className="w-fit">
        Guardar servicios
      </Button>
    </form>
  );
}
