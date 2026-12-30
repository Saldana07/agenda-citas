"use client";

import { useTransition } from "react";
import { cambiarNegocioActivo } from "../acciones";

export function SelectorNegocio({
  actual,
  opciones,
}: {
  actual: string;
  opciones: { id: string; nombre: string }[];
}) {
  const [pendiente, iniciar] = useTransition();
  if (opciones.length < 2) return null;
  return (
    <div className="grid gap-1">
      <label htmlFor="selector-negocio" className="text-xs text-muted-foreground">
        Negocio
      </label>
      <select
        id="selector-negocio"
        className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        value={actual}
        disabled={pendiente}
        onChange={(e) => iniciar(() => cambiarNegocioActivo(e.target.value))}
      >
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nombre}
          </option>
        ))}
      </select>
    </div>
  );
}
