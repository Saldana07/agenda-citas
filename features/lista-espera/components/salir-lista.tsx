"use client";

import { useState, useTransition } from "react";
import { salirListaEspera } from "../server/acciones";

export function SalirLista({ token }: { token: string }) {
  const [pendiente, iniciar] = useTransition();
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);

  if (estado?.ok) {
    return (
      <p role="status" className="c-vidrio px-4 py-3 text-center text-[15px]">
        {estado.texto}
      </p>
    );
  }
  return (
    <div className="grid gap-1.5">
      <button
        type="button"
        disabled={pendiente}
        onClick={() =>
          iniciar(async () => {
            const r = await salirListaEspera(token);
            setEstado(
              r.ok ? { ok: true, texto: "Saliste de la lista de espera." } : { ok: false, texto: r.error },
            );
          })
        }
        className="c-vidrio h-[50px] w-full text-[17px] text-[var(--c-rojo)] hover:bg-[var(--c-relleno)]"
      >
        {pendiente ? "Saliendo…" : "Salir de la lista de espera"}
      </button>
      {estado && !estado.ok && (
        <p role="alert" className="px-1 text-sm text-[var(--c-rojo)]">
          {estado.texto}
        </p>
      )}
    </div>
  );
}
