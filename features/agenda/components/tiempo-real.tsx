"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Escucha cambios en las citas del negocio (Supabase Realtime aplica RLS al
 * suscriptor) y vuelve a pedir los datos al servidor. No usa el contenido del
 * evento: la fuente de verdad siempre es una consulta fresca bajo RLS.
 */
export function AgendaTiempoReal({ negocioId }: { negocioId: string }) {
  const router = useRouter();
  const [conectado, setConectado] = useState(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const canal = supabase
      .channel(`agenda:${negocioId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "citas", filter: `negocio_id=eq.${negocioId}` },
        () => {
          if (temporizador.current) clearTimeout(temporizador.current);
          temporizador.current = setTimeout(() => router.refresh(), 300);
        },
      )
      .subscribe((estado) => setConectado(estado === "SUBSCRIBED"));

    return () => {
      if (temporizador.current) clearTimeout(temporizador.current);
      void supabase.removeChannel(canal);
    };
  }, [negocioId, router]);

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
      <span className={`size-2 rounded-full ${conectado ? "bg-emerald-500" : "bg-slate-300"}`} aria-hidden />
      {conectado ? "En vivo" : "Conectando…"}
    </span>
  );
}
